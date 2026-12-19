import * as vscode from 'vscode';
import { AgentMode } from '../../infra/llm/types';
import { ActivePersona } from '../../personas/personas';
import { DEFAULT_TERMINAL_TIMEOUT_SECONDS, resolveClampedInt } from '../../core/config/contextConfigTypes';
import { readContextConfig } from '../../core/config/contextConfig';
import { appendWorkLog } from '../../infra/storage/scratchpad';
import { runStreamingTerminal } from '../../tools/terminalExec';
import { isGitRepo } from '../../tools/tools';
import { AgentTurnHost } from './agentTurnTypes';

export function reportMaxStepsReached(
  host: AgentTurnHost,
  maxStepsHit: number,
  effectiveMode: AgentMode,
  activePersona: ActivePersona | null
): void {
  const limitMsg = `⚠️ Stopped: reached maxAgentSteps limit (${maxStepsHit}). Increase "studioCompanion.maxAgentSteps" in VS Code Settings or set "max_agent_steps" in .studio_companion/config/context_config.json.`;
  host.uiMessages.push({ type: 'info', text: limitMsg });
  host.post({ type: 'info', message: limitMsg });
  host.post({
    type: 'agentStatus',
    status: `Stopped at maxAgentSteps (${maxStepsHit})`,
    phase: activePersona ? `#${activePersona.id.toUpperCase()}` : effectiveMode.toUpperCase(),
  });
}

export async function runPostTurnVerify(host: AgentTurnHost, turnId: string): Promise<void> {
  const freshCfg = await readContextConfig();
  const verifyCmd = freshCfg.verify_command;
  const root = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
  if (!verifyCmd || !root) return;
  const vsCfg = vscode.workspace.getConfiguration('studioCompanion');
  const termTimeoutMs = resolveClampedInt(freshCfg.terminal_timeout_seconds, vsCfg.get<number>('terminalTimeoutSeconds'), DEFAULT_TERMINAL_TIMEOUT_SECONDS, 5, 600) * 1000;
  host.post({ type: 'agentStatus', status: `Verifying: ${verifyCmd}`, phase: 'VERIFY' });
  const vOut = await runStreamingTerminal(`verify_${turnId}`, verifyCmd, root, undefined, termTimeoutMs);
  const failed = /^Tool error:/i.test(vOut);
  const vMsg = `${failed ? '⚠️ Verify failed' : '✓ Verify passed'} (${verifyCmd}):\n${vOut.slice(0, 600)}`;
  host.uiMessages.push({ type: failed ? 'error' : 'info', text: vMsg });
  host.post({ type: failed ? 'error' : 'info', message: vMsg });
}

export async function recordTaskTurnCompletion(opts: {
  host: AgentTurnHost;
  turnId: string;
  effectiveMode: AgentMode;
  turnTouchedFiles: string[];
  editedFileCount: number;
  maxStepsHit: number | null;
  lastAssistantSummary: string;
  rawText: string;
}): Promise<void> {
  const { host, turnId, effectiveMode, turnTouchedFiles, editedFileCount, maxStepsHit, lastAssistantSummary, rawText } = opts;
  const filesSummary = turnTouchedFiles.length > 0 ? turnTouchedFiles.join(', ') : 'none';
  const outcome = (lastAssistantSummary || rawText).replace(/\s+/g, ' ').trim().slice(0, 130);
  void appendWorkLog({ phase: effectiveMode.toUpperCase(), action: outcome, detail: `Files: ${filesSummary} · Mode: ${effectiveMode}` });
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
