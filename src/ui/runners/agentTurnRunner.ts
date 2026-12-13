import { AgentMode, ChatMessage } from '../../infra/llm/types';
import { runAgentLoop } from '../../engine/loop/loop';
import { DEFAULT_STREAM_BATCH_INTERVAL_MS, DEFAULT_TERMINAL_TIMEOUT_SECONDS, ReasoningControlMode, ReasoningEffort, resolveClampedInt } from '../../core/config/contextConfigTypes';
import { ActivePersona } from '../../personas/personas';
import { PreprocessResult } from '../../engine/routing/preprocess';
import { appendWorkLog } from '../../infra/storage/scratchpad';
import { createStreamBatcher } from '../../engine/loop/streamBatcher';
import * as vscode from 'vscode';
import { readContextConfig } from '../../core/config/contextConfig';
import { runStreamingTerminal } from '../../tools/terminalExec';
import { DiffSummary, isGitRepo } from '../../tools/tools';
import { failLoudly } from '../../core/logging/logger';
import { AgentTurnHost } from './agentTurnTypes';

export { AgentTurnHost } from './agentTurnTypes';

export async function runNormalAgentTurn(opts: {
  host: AgentTurnHost;
  turnId: string;
  rawText: string;
  turnModelId: string;
  effectiveMode: AgentMode;
  activePersona: ActivePersona | null;
  preprocess: PreprocessResult;
  reasoningEffort?: ReasoningEffort;
  reasoningControl?: ReasoningControlMode;
  signal: AbortSignal;
}): Promise<ChatMessage[]> {
  const { host, turnId, rawText, turnModelId, effectiveMode, activePersona, preprocess, reasoningEffort, reasoningControl, signal } = opts;
  const vsCfg = vscode.workspace.getConfiguration('studioCompanion');
  const ctxCfg = await readContextConfig();
  const batchMs = resolveClampedInt(ctxCfg.stream_batch_interval_ms, vsCfg.get<number>('streamBatchIntervalMs'), DEFAULT_STREAM_BATCH_INTERVAL_MS, 0, 250);
  const batcher = createStreamBatcher(host.post, batchMs);
  let editedFileCount = 0;
  let maxStepsHit: number | null = null;
  const turnTouchedFiles: string[] = [];
  let turnReasoning = '';
  let turnAssistant = '';
  let lastAssistantSummary = '';

  const flushTurnBuffers = () => {
    batcher.flush();
    if (turnReasoning.trim()) host.uiMessages.push({ type: 'think', text: turnReasoning });
    if (turnAssistant.trim()) {
      lastAssistantSummary = turnAssistant.replace(/\s+/g, ' ').trim();
      host.uiMessages.push({ type: 'assistant', text: turnAssistant });
    }
    turnReasoning = '';
    turnAssistant = '';
  };

  try {
    const updatedHistory = await runAgentLoop(
      host.client, host.diffProvider, turnModelId, effectiveMode, host.history, signal,
      {
        onStatus: (status) => host.post({
          type: 'agentStatus',
          status: activePersona ? `#${activePersona.id} · ${status}` : status,
          phase: activePersona ? `#${activePersona.id.toUpperCase()}` : effectiveMode.toUpperCase(),
        }),
        onReasoning: (delta) => { turnReasoning += delta; batcher.pushReasoning(delta); },
        onToken: (delta) => { turnAssistant += delta; batcher.pushToken(delta); },
        onAssistantTurnEnd: () => { flushTurnBuffers(); host.post({ type: 'assistantTurnEnd' }); },
        onToolStart: (call, requiresApproval, previewDiff, guardrailReason, isEscalation) => {
          batcher.flush();
          host.uiMessages.push({ type: 'tool', callId: call.id, toolName: call.function.name, toolArgs: call.function.arguments || '{}', diff: previewDiff });
          host.post({ type: 'toolStart', call, requiresApproval, previewDiff, guardrailReason, isEscalation });
          if (requiresApproval) {
            void host.notifyUser(
              isEscalation ? 'warn' : 'info',
              isEscalation ? `Studio Companion: ${guardrailReason || call.function.name} — Human approval required.` : `Studio Companion: Approve ${call.function.name} in chat to continue.`,
              'Open Chat', () => host.focusChatView()
            );
          }
        },
        onToolOutput: (callId: string, chunk: string) => batcher.pushToolOutput(callId, chunk),
        onToolFinish: (callId: string, result: string, diff?: DiffSummary) => {
          batcher.flush();
          const rec = [...host.uiMessages].reverse().find((m) => m.type === 'tool' && m.callId === callId);
          if (rec) { rec.toolResult = result; if (diff) rec.diff = diff; }
          host.post({ type: 'toolFinish', callId, result, diff });
        },
        onSnapshots: async (snapshots) => {
          for (const s of snapshots) if (!turnTouchedFiles.includes(s.relPath)) turnTouchedFiles.push(s.relPath);
          editedFileCount = turnTouchedFiles.length;
          await host.recordSnapshots(turnId, snapshots);
        },
        onUsage: (usage) => { if (usage.prompt_tokens > 0) host.lastPromptTokens = usage.prompt_tokens; host.emitContextUsage(usage.tokensPerSec); },
        onMaxStepsReached: (limit) => { maxStepsHit = limit; },
        requestApproval: (call) => host.requestApproval(call),
        requestEscalation: (info) => host.requestEscalation(info),
        consumeSteeringMessages: () => host.consumeSteeringMessages(),
        registerSteerInterrupt: host.registerSteerInterrupt,
      },
      host.currentMethodology,
      activePersona,
      { disableTools: !preprocess.useTools, temperatureOverride: preprocess.temperatureOverride, maxTokensOverride: preprocess.maxTokensOverride, maxTokens: host.maxTokens, autoCompactThreshold: host.autoCompactThreshold, reasoningEffort, reasoningControl }
    );

    if (maxStepsHit !== null && !signal.aborted) {
      const limitMsg = `⚠️ Stopped: reached maxAgentSteps limit (${maxStepsHit}). Increase "studioCompanion.maxAgentSteps" in VS Code Settings or set "max_agent_steps" in .studio_companion/config/context_config.json.`;
      host.uiMessages.push({ type: 'info', text: limitMsg });
      host.post({ type: 'info', message: limitMsg });
      host.post({
        type: 'agentStatus',
        status: `Stopped at maxAgentSteps (${maxStepsHit})`,
        phase: activePersona ? `#${activePersona.id.toUpperCase()}` : effectiveMode.toUpperCase(),
      });
    }

    if (editedFileCount > 0 && !signal.aborted) {
      const freshCfg = await readContextConfig();
      const verifyCmd = freshCfg.verify_command;
      const root = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
      if (verifyCmd && root) {
        const termTimeoutMs = resolveClampedInt(freshCfg.terminal_timeout_seconds, vsCfg.get<number>('terminalTimeoutSeconds'), DEFAULT_TERMINAL_TIMEOUT_SECONDS, 5, 600) * 1000;
        host.post({ type: 'agentStatus', status: `Verifying: ${verifyCmd}`, phase: 'VERIFY' });
        const vOut = await runStreamingTerminal(`verify_${turnId}`, verifyCmd, root, undefined, termTimeoutMs);
        const failed = /^Tool error:/i.test(vOut);
        const vMsg = `${failed ? '⚠️ Verify failed' : '✓ Verify passed'} (${verifyCmd}):\n${vOut.slice(0, 600)}`;
        host.uiMessages.push({ type: failed ? 'error' : 'info', text: vMsg });
        host.post({ type: failed ? 'error' : 'info', message: vMsg });
      }
    }
    if (preprocess.intent === 'task') {
      const filesSummary = turnTouchedFiles.length > 0 ? turnTouchedFiles.join(', ') : 'none';
      const outcome = (lastAssistantSummary || rawText).replace(/\s+/g, ' ').trim().slice(0, 130);
      void appendWorkLog({
        phase: effectiveMode.toUpperCase(),
        action: outcome,
        detail: `Files: ${filesSummary} · Mode: ${effectiveMode}`,
      });
      const baseSummary = editedFileCount > 0 ? `Updated ${editedFileCount} file(s): ${turnTouchedFiles.join(', ')}` : 'Task step finished.';
      host.post({
        type: 'turnComplete',
        turnId,
        summary: maxStepsHit !== null ? `${baseSummary} (Stopped at maxAgentSteps limit: ${maxStepsHit})` : baseSummary,
        touchedFiles: turnTouchedFiles,
        hasGitBranch: await isGitRepo(),
        hitMaxSteps: maxStepsHit !== null,
        maxStepsLimit: maxStepsHit,
      });
    }

    if (editedFileCount > 0) {
      void host.notifyUser('info', `Studio Companion updated ${editedFileCount} file(s). Review changes in chat.`, 'Review Changes', () => host.focusChatView());
    }
    if (host.maxTokens && (host.lastPromptTokens ?? 0) >= host.maxTokens * host.autoCompactThreshold && updatedHistory.length >= 2) {
      await host.onCompactNeeded();
    }
    return updatedHistory;
  } catch (err) {
    if (!(err instanceof Error && err.name === 'AbortError')) {
      const errText = err instanceof Error ? err.message : String(err);
      void appendWorkLog({ phase: 'ERROR', action: 'Agent turn failed', detail: `Error: ${errText.slice(0, 140)}` });
      const fullMsg = failLoudly('AgentTurn', 'Request failed', err, { postToWebview: (m) => host.post(m) });
      host.uiMessages.push({ type: 'error', text: fullMsg });
    }
    return host.history;
  } finally {
    flushTurnBuffers();
  }
}
