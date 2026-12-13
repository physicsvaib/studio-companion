import { LMStudioClient } from '../../../infra/llm/client';
import { ChatMessage, MethodologyMode } from '../../../infra/llm/types';
import { DiffContentProvider } from '../../../tools/diffProvider';
import { runAgentLoop } from '../../loop/loop';
import { ActivePersona } from '../../../personas/personas';
import {
  appendProblemFaced,
  getRecentProblemsSlice,
  markHandoffTaskDone,
  parseHandoffTasks,
  readScratchFile,
  updateLastProblemSolution,
} from '../../../infra/storage/scratchpad';
import { commitExpressHandoff, createExpressBranch } from '../../../tools/tools';
import { ExpressCallbacks } from './expressTypes';

export { ExpressCallbacks, ExpressPlanOutcome } from './expressTypes';
export { refineExpressPlan, runExpressPlanner, summarizeExpressCompletion } from './expressPlanner';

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
  if (branchName) {
    callbacks.onStatus(`Created Express git branch: ${branchName}`, 'GIT');
  }

  while (true) {
    if (signal.aborted) return { completed: completedCount, total: totalTasks, stoppedEarly: true, branchName, commitCount };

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

      const goal = await readScratchFile('goal.md');
      const userCtx = await readScratchFile('user_given_context.md');
      const problemsSlice = attempt > 1 || userGuidance ? await getRecentProblemsSlice(1400) : '';

      const workerPrompt = [
        'You are an Express Worker executing ONE modular task in a fresh context window.',
        'You have full autonomous tools. Read existing target files if present, or create missing files immediately with create_file without repeating list_files. Never ask the user to create files or list Next Steps for User.',
        'If you need symbol/relationship details, read .studio_companion/scratch_pad/extracted_entities.md or relations.md on demand.',
        '',
        `=== GOAL ===\n${goal.slice(0, 1200)}`,
        userCtx ? `\n=== USER CONTEXT & PREFERENCES ===\n${userCtx.slice(0, 1000)}` : '',
        `\n=== CURRENT TASK (${nextTask.index + 1}/${totalTasks}) ===\n${nextTask.title}`,
        problemsSlice ? `\n=== RECENT PROBLEMS & FIXES ===\n${problemsSlice}` : '',
        userGuidance ? `\n=== USER GUIDANCE FOR RETRY ===\n${userGuidance}` : '',
      ].filter(Boolean).join('\n');

      try {
        await runAgentLoop(
          client, diffProvider, modelId, 'auto', [{ role: 'user', content: workerPrompt }], signal,
          {
            onStatus: (s) => callbacks.onStatus(s, `TASK ${nextTask.index + 1}/${totalTasks}`),
            onReasoning: callbacks.onReasoning,
            onToken: callbacks.onToken,
            onAssistantTurnEnd: callbacks.onAssistantTurnEnd,
            onToolStart: callbacks.onToolStart,
            onToolFinish: callbacks.onToolFinish,
            onSnapshots: callbacks.onSnapshots,
            onUsage: () => {},
            requestApproval: callbacks.requestApproval,
            requestEscalation: callbacks.requestEscalation,
            consumeSteeringMessages: callbacks.consumeSteeringMessages,
            registerSteerInterrupt: callbacks.registerSteerInterrupt,
          },
          methodology, persona
        );

        await markHandoffTaskDone(nextTask.index, `Done on attempt ${attempt}`);
        if (branchName) {
          const committed = await commitExpressHandoff(`chore(express): step ${nextTask.index + 1}/${totalTasks} - ${nextTask.title.slice(0, 60)}`);
          if (committed) commitCount++;
        }
        if (attempt > 1) {
          await updateLastProblemSolution(userGuidance ? `Resolved with user guidance: ${userGuidance}` : `Resolved on retry attempt ${attempt}`);
        }
        taskSucceeded = true;
        completedCount++;
        await new Promise((r) => setTimeout(r, 250));
      } catch (err) {
        if (signal.aborted) return { completed: completedCount, total: totalTasks, stoppedEarly: true, branchName, commitCount };
        const errMsg = err instanceof Error ? err.message : String(err);
        await appendProblemFaced({ taskTitle: nextTask.title, attempt, problem: errMsg });

        if (attempt >= 3) {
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
  }

  return { completed: completedCount, total: totalTasks, stoppedEarly: false, branchName, commitCount };
}
