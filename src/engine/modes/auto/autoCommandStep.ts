import { LMStudioClient } from '../../../infra/llm/client';
import { getTerminalTimeoutMs, runStreamingTerminal } from '../../../tools/terminalExec';
import { stripThinkAndFences } from './autoSteps';
import { AutoTaskLedger, LedgerStep, writeAutoLedger } from './taskLedger';

function looksLikeShellCommand(raw: string): boolean {
  const s = raw.trim();
  if (!s || /^\.{1,2}\/?$/.test(s)) return false;
  if (/^[a-zA-Z0-9_./-]+\.(ts|js|tsx|jsx|py|rs|go|md|json|toml|yaml|yml)$/i.test(s)) return false;
  return /\s/.test(s) || /^(ls|pwd|git|cargo|npm|npx|yarn|pnpm|python|python3|pytest|pip|uv|mkdir|touch|rm|cp|mv|echo|cat|make|cmake|go|rustc)\b/.test(s);
}

async function resolveCommandText(
  client: LMStudioClient,
  modelId: string,
  signal: AbortSignal,
  goal: string,
  step: LedgerStep
): Promise<string> {
  if (looksLikeShellCommand(step.targetPath)) return step.targetPath.trim();
  if (looksLikeShellCommand(step.description)) return step.description.trim();
  const raw = await client.completeOnce(
    modelId,
    [
      {
        role: 'system',
        content: 'Output ONLY a single-line POSIX/Windows-compatible shell command to execute this step. No markdown, no prose, no backticks.',
      },
      {
        role: 'user',
        content: `Goal: ${goal}\nStep: ${step.title}\nDetails: ${step.description}\nTarget: ${step.targetPath || '.'}`,
      },
    ],
    signal,
    0.1
  );
  return stripThinkAndFences(raw).split('\n')[0].trim();
}

export async function runAutoCommandStep(opts: {
  client: LMStudioClient;
  modelId: string;
  root: string;
  signal: AbortSignal;
  ledger: AutoTaskLedger;
  step: LedgerStep;
  stepIdx: number;
}): Promise<void> {
  const { client, modelId, root, signal, ledger, step, stepIdx } = opts;
  const cmd = await resolveCommandText(client, modelId, signal, ledger.goal, step);
  if (!cmd || /^\.{1,2}\/?$/.test(cmd)) {
    step.status = 'failed';
    step.notes = 'Tool error: Could not resolve a valid shell command for this step.';
    await writeAutoLedger(ledger);
    return;
  }
  const out = await runStreamingTerminal(`auto_cmd_${stepIdx}`, cmd, root, undefined, await getTerminalTimeoutMs());
  step.status = /^Tool error:/i.test(out) ? 'failed' : 'done';
  step.notes = out.slice(0, 500);
  await writeAutoLedger(ledger);
}
