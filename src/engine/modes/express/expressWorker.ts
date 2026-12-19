import { LMStudioClient } from '../../../infra/llm/client';
import { MethodologyMode } from '../../../infra/llm/types';
import {
  getRecentProblemsSlice,
  HandoffTask,
  markHandoffTaskDone,
  readScratchFile,
  updateLastProblemSolution,
} from '../../../infra/storage/scratchpad';
import { ActivePersona } from '../../../personas/personas';
import { DiffContentProvider } from '../../../tools/diffProvider';
import { commitExpressHandoff } from '../../../tools/tools';
import { runAgentLoop } from '../../loop/loop';
import { ExpressCallbacks } from './expressTypes';

export async function buildExpressWorkerPrompt(
  task: HandoffTask,
  totalTasks: number,
  attempt: number,
  userGuidance: string
): Promise<string> {
  const goal = await readScratchFile('goal.md');
  const userCtx = await readScratchFile('user_given_context.md');
  const problemsSlice = attempt > 1 || userGuidance ? await getRecentProblemsSlice(1400) : '';
  return [
    'You are an Express Worker executing ONE modular task in a fresh context window.',
    'You have full autonomous tools. Read existing target files if present, or create missing files immediately with create_file without repeating list_files. Never ask the user to create files or list Next Steps for User.',
    'If you need symbol/relationship details, read .studio_companion/scratch_pad/extracted_entities.md or relations.md on demand.',
    '',
    `=== GOAL ===\n${goal.slice(0, 1200)}`,
    userCtx ? `\n=== USER CONTEXT & PREFERENCES ===\n${userCtx.slice(0, 1000)}` : '',
    `\n=== CURRENT TASK (${task.index + 1}/${totalTasks}) ===\n${task.title}`,
    problemsSlice ? `\n=== RECENT PROBLEMS & FIXES ===\n${problemsSlice}` : '',
    userGuidance ? `\n=== USER GUIDANCE FOR RETRY ===\n${userGuidance}` : '',
  ].filter(Boolean).join('\n');
}

export async function executeExpressAttempt(opts: {
  client: LMStudioClient;
  diffProvider: DiffContentProvider;
  modelId: string;
  signal: AbortSignal;
  callbacks: ExpressCallbacks;
  methodology: MethodologyMode;
  persona?: ActivePersona | null;
  task: HandoffTask;
  totalTasks: number;
  attempt: number;
  userGuidance: string;
  branchName: string | null;
}): Promise<boolean> {
  const { task, totalTasks, attempt, userGuidance, callbacks } = opts;
  const workerPrompt = await buildExpressWorkerPrompt(task, totalTasks, attempt, userGuidance);
  await runAgentLoop(
    opts.client, opts.diffProvider, opts.modelId, 'auto', [{ role: 'user', content: workerPrompt }], opts.signal,
    {
      onStatus: (s) => callbacks.onStatus(s, `TASK ${task.index + 1}/${totalTasks}`),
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
    opts.methodology, opts.persona
  );

  await markHandoffTaskDone(task.index, `Done on attempt ${attempt}`);
  let committed = false;
  if (opts.branchName) {
    committed = await commitExpressHandoff(`chore(express): step ${task.index + 1}/${totalTasks} - ${task.title.slice(0, 60)}`);
  }
  if (attempt > 1) {
    await updateLastProblemSolution(userGuidance ? `Resolved with user guidance: ${userGuidance}` : `Resolved on retry attempt ${attempt}`);
  }
  return committed;
}
