import { LMStudioClient } from '../../../infra/llm/client';
import { MethodologyMode } from '../../../infra/llm/types';
import {
  appendProblemFaced,
  markHandoffTaskDone,
  parseHandoffTasks,
  readScratchFile,
  updateLastProblemSolution,
} from '../../../infra/storage/scratchpad';
import { ActivePersona } from '../../../personas/personas';
import { DiffContentProvider } from '../../../tools/diffProvider';
import { createExpressBranch } from '../../../tools/tools';
import { ExpressCallbacks } from './expressTypes';
import { executeExpressAttempt } from './expressWorker';

export { refineExpressPlan, runExpressPlanner, summarizeExpressCompletion } from './expressPlanner';
export { ExpressCallbacks, ExpressPlanOutcome } from './expressTypes';

export async function runExpressWorkerLoop(
  client: LMStudioClient,
  diffProvider: DiffContentProvider,
  modelId: string,
  signal: AbortSignal,
  callbacks: ExpressCallbacks,
  methodology: MethodologyMode = 'standard',
  persona?: ActivePersona | null
): Promise<{
  completed: number;
  total: number;
  stoppedEarly: boolean;
  branchName: string | null;
  commitCount: number;
}> {
  let handoff = await readScratchFile('handoff.md');
  let tasks = parseHandoffTasks(handoff);
  const totalTasks = tasks.length;
  let completedCount = tasks.filter((t) => t.done).length;

  const initialGoal = await readScratchFile('goal.md');
  const branchName = await createExpressBranch(initialGoal.replace(/^#.*$/gm, '').trim() || 'run');
  let commitCount = 0;
  if (branchName) callbacks.onStatus(`Created Express git branch: ${branchName}`, 'GIT');

  while (!signal.aborted) {
    handoff = await readScratchFile('handoff.md');
    tasks = parseHandoffTasks(handoff);
    const nextTask = tasks.find((t) => !t.done);
    if (!nextTask) break;

    let taskSucceeded = false;
    let attempt = 0;
    let userGuidance = '';

    while (!taskSucceeded && !signal.aborted) {
      attempt++;
      callbacks.onClearContext(`Starting Task ${nextTask.index + 1}/${totalTasks} (Attempt ${attempt}/3)`);
      callbacks.onProgress({ taskIndex: nextTask.index, totalTasks, title: nextTask.title, attempt });
      try {
        const committed = await executeExpressAttempt({ client, diffProvider, modelId, signal, callbacks, methodology, persona, task: nextTask, totalTasks, attempt, userGuidance, branchName });
        if (committed) commitCount++;
        taskSucceeded = true;
        completedCount++;
        await new Promise((r) => setTimeout(r, 250));
      } catch (err) {
        if (signal.aborted) return { completed: completedCount, total: totalTasks, stoppedEarly: true, branchName, commitCount };
        const errMsg = err instanceof Error ? err.message : String(err);
        await appendProblemFaced({ taskTitle: nextTask.title, attempt, problem: errMsg });
        if (attempt < 3) continue;
        callbacks.onStatus('Escalated to user after 3 failed attempts.', 'ESCALATED');
        const decision = await callbacks.requestEscalation({ taskTitle: nextTask.title, error: errMsg, attempts: attempt });
        if (decision.action === 'stop') return { completed: completedCount, total: totalTasks, stoppedEarly: true, branchName, commitCount };
        if (decision.action === 'skip') {
          await markHandoffTaskDone(nextTask.index, 'Skipped by user');
          await updateLastProblemSolution('Skipped by user');
          taskSucceeded = true;
        } else {
          attempt = 0;
          userGuidance = decision.guidance || '';
        }
      }
    }
  }
  return { completed: completedCount, total: totalTasks, stoppedEarly: signal.aborted, branchName, commitCount };
}
