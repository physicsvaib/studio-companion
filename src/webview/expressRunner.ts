import { ToolCall } from '../lmstudio/types';
import { runExpressWorkerLoop, summarizeExpressCompletion } from '../agent/express';
import { appendWorkLog, markLastEditedCompleted } from '../agent/scratchpad';
import { commitSelfChangesAndPush } from '../agent/gitSelfChanges';
import { failLoudly } from '../logger';
import { ExpressHost } from './expressPlanRunner';

export { ExpressHost, startOrRefineExpressPlan } from './expressPlanRunner';

export async function executeExpressPlan(host: ExpressHost): Promise<void> {
  if (!host.selectedModelId) return;
  host.awaitingExpressPlanConfirm = false;
  host.clearHistoryForExpress();
  host.emitContextUsage();

  const turnId = `express_${Date.now()}`;
  const ac = new AbortController();
  host.setAbortController(ac);
  host.post({ type: 'generationStart', turnId, phase: 'EXPRESS' });

  try {
    const summary = await runExpressWorkerLoop(
      host.client,
      host.diffProvider,
      host.selectedModelId,
      ac.signal,
      {
        onStatus: (status, phase) => host.post({ type: 'agentStatus', status, phase }),
        onClearContext: (reason) => {
          host.clearHistoryForExpress();
          host.emitContextUsage();
          host.post({ type: 'info', message: `Context cleared · ${reason}` });
        },
        onProgress: (info) => host.post({ type: 'expressProgress', ...info }),
        onReasoning: (delta) => host.post({ type: 'reasoningToken', delta }),
        onToken: (delta) => host.post({ type: 'streamToken', delta }),
        onAssistantTurnEnd: () => host.post({ type: 'assistantTurnEnd' }),
        onToolStart: (call, requiresApproval, previewDiff, guardrailReason, isEscalation) => {
          host.post({ type: 'toolStart', call, requiresApproval, previewDiff, guardrailReason, isEscalation });
          if (requiresApproval) {
            void host.notifyUser(
              isEscalation ? 'warn' : 'info',
              isEscalation
                ? `Studio Companion: ${guardrailReason || call.function.name} — Human approval required.`
                : `Studio Companion: Approve ${call.function.name} in chat to continue.`,
              'Open Chat',
              () => host.focusChatView()
            );
          }
        },
        onToolFinish: (callId, result, diff) => host.post({ type: 'toolFinish', callId, result, diff }),
        requestApproval: (call: ToolCall) => host.requestApproval(call),
        onSnapshots: async (snapshots) => { await host.recordSnapshots(turnId, snapshots); },
        requestEscalation: (info) => host.requestEscalation(info),
        consumeSteeringMessages: () => host.consumeSteeringMessages(),
      },
      host.currentMethodology,
      host.activeExpressPersona
    );

    const doneMsg = summary.stoppedEarly
      ? `Express paused (${summary.completed}/${summary.total} tasks completed).`
      : `Express complete (${summary.completed}/${summary.total} tasks finished).`;

    host.post({ type: 'agentStatus', status: 'Summarizing completed work...', phase: 'SUMMARY' });
    const touchedFiles = host.getTouchedFiles();
    const finalSummary = await summarizeExpressCompletion(host.client, host.selectedModelId, touchedFiles, ac.signal);
    host.post({ type: 'streamToken', delta: finalSummary });
    host.post({ type: 'assistantTurnEnd' });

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
  } catch (err) {
    if (!(err instanceof Error && err.name === 'AbortError')) {
      const msg = err instanceof Error ? err.message : String(err);
      void appendWorkLog({ phase: 'ERROR', action: 'Express execution failed', detail: `Error: ${msg.slice(0, 140)}` });
      failLoudly('Express', 'Express execution failed', err, { postToWebview: (m) => host.post(m) });
    }
  } finally {
    host.setAbortController(undefined);
    host.post({ type: 'generationEnd', turnId });
    host.emitContextUsage();
  }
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
