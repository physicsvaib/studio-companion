import { summarizeExpressCompletion } from '../../engine/modes/express/express';
import { refreshProjectIndexFast } from '../../infra/storage/projectIndex';
import { refreshProjectPadFast } from '../../infra/storage/projectPad';
import { appendWorkLog, markLastEditedCompleted } from '../../infra/storage/scratchpad';
import { commitSelfChangesAndPush } from '../../tools/gitSelfChanges';
import { ExpressHost } from './expressPlanRunner';

export async function finalizeExpressExecution(
  host: ExpressHost,
  summary: { completed: number; total: number; stoppedEarly: boolean; branchName?: string; commitCount: number },
  signal: AbortSignal
): Promise<void> {
  const doneMsg = summary.stoppedEarly
    ? `Express paused (${summary.completed}/${summary.total} tasks completed).`
    : `Express complete (${summary.completed}/${summary.total} tasks finished).`;

  host.post({ type: 'agentStatus', status: 'Summarizing completed work...', phase: 'SUMMARY' });
  const touchedFiles = host.getTouchedFiles();
  const finalSummary = await summarizeExpressCompletion(host.client, host.selectedModelId, touchedFiles, signal);
  host.post({ type: 'streamToken', delta: finalSummary });
  host.post({ type: 'assistantTurnEnd' });
  await Promise.all([refreshProjectPadFast(), refreshProjectIndexFast()]);

  void appendWorkLog({
    phase: 'EXPRESS',
    action: doneMsg,
    detail: `Files: ${touchedFiles.join(', ') || 'none'} · Branch: ${summary.branchName || 'none'}`,
  });

  if (!summary.stoppedEarly) void markLastEditedCompleted();
  host.post({ type: 'turnComplete', summary: doneMsg, touchedFiles, hasGitBranch: Boolean(summary.branchName) });

  if (summary.branchName && summary.commitCount > 0) {
    host.post({ type: 'expressPushReady', branchName: summary.branchName, commitCount: summary.commitCount });
  }
  void host.notifyUser('info', `Studio Companion: ${doneMsg}`, 'Open Chat', () => host.focusChatView());
}

export async function handlePushSelfChanges(host: ExpressHost, branchName?: string): Promise<void> {
  try {
    host.post({ type: 'agentStatus', status: `Pushing ${branchName || 'self-made changes'} to origin...`, phase: 'GIT' });
    const res = await commitSelfChangesAndPush(host.getTouchedFiles(), undefined, branchName || undefined);
    const msg = res.committedFiles.length > 0
      ? `Committed ${res.committedFiles.length} self-made file(s) and pushed ${res.pushedBranch}.`
      : `Pushed ${res.pushedBranch} to origin.`;
    host.post({ type: 'info', message: msg });
    void host.notifyUser('info', `Studio Companion: ${msg}`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    host.post({ type: 'error', message: `Git push failed: ${msg}` });
  }
}
