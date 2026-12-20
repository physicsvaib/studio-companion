import * as vscode from 'vscode';
import { AgentMode, ChatMessage } from '../../infra/llm/types';
import { runAgentLoop } from '../../engine/loop/loop';
import { DEFAULT_STREAM_BATCH_INTERVAL_MS, ReasoningControlMode, ReasoningEffort, resolveClampedInt } from '../../core/config/contextConfigTypes';
import { ActivePersona } from '../../personas/personas';
import { PreprocessResult } from '../../engine/routing/preprocess';
import { appendWorkLog } from '../../infra/storage/scratchpad';
import { createStreamBatcher } from '../../engine/loop/streamBatcher';
import { readContextConfig } from '../../core/config/contextConfig';
import { DiffSummary } from '../../tools/tools';
import { failLoudly } from '../../core/logging/logger';
import { createPeerToolFilter, isPeerMode } from '../../engine/modes/udd/peerCommentary'; import { speakPeerText } from '../controllers/ttsController'; import { createTtsStreamBuffer } from '../controllers/ttsStreamBuffer';
import { AgentTurnHost } from './agentTurnTypes';
import { recordTaskTurnCompletion, reportMaxStepsReached, runPostTurnVerify } from './agentTurnPostActions';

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
  const batcher = createStreamBatcher(host.post, batchMs); const ttsStream = createTtsStreamBuffer(isPeerMode(effectiveMode), (s) => speakPeerText(s, host.post)); const peerFilter = createPeerToolFilter(effectiveMode, (m) => { host.post(m); const r = m as Record<string, unknown>; if (r?.type === 'info' && typeof r.message === 'string') speakPeerText(r.message, host.post); }, host.uiMessages as unknown as Array<Record<string, unknown>>);
  let editedFileCount = 0;
  let maxStepsHit: number | null = null;
  const turnTouchedFiles: string[] = [];
  let turnReasoning = '';
  let turnAssistant = '';
  let lastAssistantSummary = '';

  const flushTurnBuffers = () => {
    batcher.flush();
    if (turnReasoning.trim()) host.uiMessages.push({ type: 'think', text: turnReasoning });
    if (turnAssistant.trim()) { lastAssistantSummary = turnAssistant.replace(/\s+/g, ' ').trim(); host.uiMessages.push({ type: 'assistant', text: turnAssistant }); ttsStream.flush(); }
    turnReasoning = ''; turnAssistant = '';
  };

  try {
    const updatedHistory = await runAgentLoop(
      host.client, host.diffProvider, turnModelId, effectiveMode, host.history, signal,
      {
        onStatus: (status) => host.post({ type: 'agentStatus', status: activePersona ? `#${activePersona.id} · ${status}` : status, phase: activePersona ? `#${activePersona.id.toUpperCase()}` : isPeerMode(effectiveMode) ? 'PEER' : (host.getCurrentMode?.() ?? effectiveMode).toUpperCase() }),
        onReasoning: (delta) => { turnReasoning += delta; batcher.pushReasoning(delta); },
        onToken: (delta) => { turnAssistant += delta; batcher.pushToken(delta); ttsStream.push(delta); },
        onAssistantTurnEnd: () => { flushTurnBuffers(); host.post({ type: 'assistantTurnEnd' }); },
        onToolStart: (call, requiresApproval, previewDiff, guardrailReason, isEscalation) => {
          batcher.flush(); if (peerFilter.onStart(call, requiresApproval)) return;
          host.uiMessages.push({ type: 'tool', callId: call.id, toolName: call.function.name, toolArgs: call.function.arguments || '{}', diff: previewDiff });
          host.post({ type: 'toolStart', call, requiresApproval, previewDiff, guardrailReason, isEscalation });
          if (requiresApproval) void host.notifyUser(isEscalation ? 'warn' : 'info', isEscalation ? `Studio Companion: ${guardrailReason || call.function.name} — Human approval required.` : `Studio Companion: Approve ${call.function.name} in chat to continue.`, 'Open Chat', () => host.focusChatView());
        },
        onToolOutput: (callId: string, chunk: string) => { if (!peerFilter.isHidden(callId)) batcher.pushToolOutput(callId, chunk); },
        onToolFinish: (callId: string, result: string, diff?: DiffSummary) => {
          batcher.flush(); if (peerFilter.isHidden(callId)) { peerFilter.clearHidden(callId); return; }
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
        consumeSteeringMessages: () => host.consumeSteeringMessages(), registerSteerInterrupt: host.registerSteerInterrupt, getCurrentMode: host.getCurrentMode,
      },
      host.currentMethodology,
      activePersona,
      { disableTools: !preprocess.useTools, temperatureOverride: preprocess.temperatureOverride, maxTokensOverride: preprocess.maxTokensOverride, maxTokens: host.maxTokens, autoCompactThreshold: host.autoCompactThreshold, reasoningEffort, reasoningControl }
    );
    if (maxStepsHit !== null && !signal.aborted) reportMaxStepsReached(host, maxStepsHit, effectiveMode, activePersona);
    if (editedFileCount > 0 && !signal.aborted) await runPostTurnVerify(host, turnId);
    if (preprocess.intent === 'task') await recordTaskTurnCompletion({ host, turnId, effectiveMode, turnTouchedFiles, editedFileCount, maxStepsHit, lastAssistantSummary, rawText });
    if (editedFileCount > 0) void host.notifyUser('info', `Studio Companion updated ${editedFileCount} file(s). Review changes in chat.`, 'Review Changes', () => host.focusChatView());
    if (host.maxTokens && (host.lastPromptTokens ?? 0) >= host.maxTokens * host.autoCompactThreshold && updatedHistory.length >= 2) await host.onCompactNeeded();
    return updatedHistory;
  } catch (err) {
    if (!(err instanceof Error && err.name === 'AbortError')) {
      const errText = err instanceof Error ? err.message : String(err);
      void appendWorkLog({ phase: 'ERROR', action: 'Agent turn failed', detail: `Error: ${errText.slice(0, 140)}` });
      const fullMsg = failLoudly('AgentTurn', 'Request failed', err, { postToWebview: (m) => host.post(m) });
      host.uiMessages.push({ type: 'error', text: fullMsg });
    }
    return host.history;
  } finally { flushTurnBuffers(); }
}
