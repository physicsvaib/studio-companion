import { LMStudioClient } from '../lmstudio/client';
import { ChatMessage, MethodologyMode, ToolCall } from '../lmstudio/types';
import { getMethodologyLabel, getMethodologyPromptNote } from './methodology';
import { estimateTextTokens, getWorkspaceSummary } from './context';
import { DiffContentProvider } from './diffProvider';
import { runAgentLoop } from './loop';
import { readGuidanceTextSync } from './ruleset';
import { ActivePersona } from './personas';
import {
  HandoffTask,
  appendProblemFaced,
  getRecentProblemsSlice,
  markHandoffTaskDone,
  parseHandoffTasks,
  readScratchFile,
  updateLastProblemSolution,
  writeScratchFile,
} from './scratchpad';
import { DiffSummary, FileSnapshot, commitExpressHandoff, createExpressBranch, executeTool } from './tools';

export interface ExpressPlanOutcome {
  canProceed: boolean;
  blockerReason?: string;
  userOutcome: string;
  methodology: MethodologyMode;
  assumptions: string[];
  tasks: HandoffTask[];
}

export interface ExpressCallbacks {
  onStatus: (status: string, phase?: string) => void;
  onClearContext: (reason: string) => void;
  onProgress: (info: { taskIndex: number; totalTasks: number; title: string; attempt: number }) => void;
  onReasoning: (delta: string) => void;
  onToken: (delta: string) => void;
  onAssistantTurnEnd: (content: string) => void;
  onToolStart: (
    call: ToolCall,
    requiresApproval: boolean,
    previewDiff?: DiffSummary,
    guardrailReason?: string,
    isEscalation?: boolean
  ) => void;
  onToolFinish: (callId: string, result: string, diff?: DiffSummary) => void;
  onSnapshots: (snapshots: FileSnapshot[]) => void;
  requestApproval: (call: ToolCall) => Promise<boolean>;
  requestEscalation: (info: {
    taskTitle: string;
    error: string;
    attempts: number;
  }) => Promise<{ action: 'retry' | 'skip' | 'stop'; guidance?: string }>;
}

export async function runExpressPlanner(
  client: LMStudioClient,
  modelId: string,
  contextLength: number | null,
  userPrompt: string,
  attachedContext: string,
  signal: AbortSignal,
  onStatus: (s: string, phase?: string) => void,
  methodology: MethodologyMode = 'standard',
  discoveryContext = '',
  persona?: ActivePersona | null
): Promise<ExpressPlanOutcome> {
  onStatus('Inspecting workspace & context budget...', 'PLANNING');

  const fileListRes = await executeTool('list_files', { glob: '**/*', limit: 80 });
  const diagRes = await executeTool('get_diagnostics', {});

  const promptTokens = estimateTextTokens(userPrompt + attachedContext + fileListRes.output);
  if (contextLength && promptTokens > contextLength * 0.65) {
    return {
      canProceed: false,
      blockerReason: `Input + workspace context (~${promptTokens} tokens) already exceeds 65% of the active model's ${contextLength}-token context window. Please split this task into smaller parts manually.`,
      userOutcome: '',
      methodology,
      assumptions: [],
      tasks: [],
    };
  }

  const ctxNote = contextLength
    ? `Active LM Studio model context window: ${contextLength} tokens.`
    : 'Active LM Studio model context window: unknown (keep each task ultra-small and modular).';

  const plannerMessages: ChatMessage[] = [
    {
      role: 'system',
      content: [
        'You are the Express Planning Agent for Studio Companion.',
        persona ? `=== ACTIVE PERSONA (#${persona.id} · ${persona.name}) ===\n${persona.prompt}` : '',
        ctxNote,
        getMethodologyPromptNote(methodology),
        (() => { const g = readGuidanceTextSync(); return g ? `Project Guidance:\n${g}` : ''; })(),
        'Break the user request into small, modular, single-context-window tasks that a fresh worker agent can execute one at a time.',
        'Be CONCISE: keep "user_outcome" to 1-2 short sentences, and keep each task in "tasks" to one short line naming exact file(s).',
        'Include an "assumptions" array listing ALL assumptions, methodology constraints, and workspace/user inputs being taken in.',
        'If the task is too massive or vague to fit into small modular steps without risking context overflow, set "can_proceed": false and explain how to split it.',
        'Return ONLY valid JSON with this exact schema:',
        '{',
        '  "can_proceed": true,',
        '  "blocker_reason": "",',
        '  "user_outcome": "1-2 concise sentences on what the user will be able to do once finished.",',
        '  "assumptions": ["Assumption or input 1", "Assumption or input 2"],',
        '  "goal_md": "# Goal\\n...",',
        '  "user_given_context_md": "# User Preferences & Context\\n...",',
        '  "tasks": [',
        '    "Create/update <file> to <short action>",',
        '    "Wire <X> into <file> and verify"',
        '  ],',
        '  "extracted_entities_md": "# Extracted Entities\\n- Files: ...\\n- Symbols: ...",',
        '  "relations_md": "# Module Relations\\n..."',
        '}',
      ]
        .filter(Boolean)
        .join('\n'),
    },
    {
      role: 'user',
      content: [
        `User Request: ${userPrompt}`,
        '',
        getWorkspaceSummary(),
        '',
        `Workspace Files (sample):\n${fileListRes.output.slice(0, 3000)}`,
        '',
        `Current Diagnostics:\n${diagRes.output.slice(0, 1000)}`,
        `Methodology: ${getMethodologyLabel(methodology)}`,
        discoveryContext ? `\nInteractive User Alignment:\n${discoveryContext.slice(0, 2500)}` : '',
        attachedContext ? `\nAttached Context:\n${attachedContext.slice(0, 4000)}` : '',
      ]
        .filter(Boolean)
        .join('\n'),
    },
  ];

  onStatus('Designing concise modular plan...', 'PLANNING');
  const raw = await client.completeOnce(modelId, plannerMessages, signal);
  const parsed = parsePlannerJson(raw);

  if (!parsed.can_proceed) {
    return {
      canProceed: false,
      blockerReason:
        parsed.blocker_reason ||
        'Task is too large for the current context window. Please split it into smaller requests.',
      userOutcome: '',
      methodology,
      assumptions: [],
      tasks: [],
    };
  }

  const handoffMd = [
    '# Express Handoff Plan',
    '',
    '## What You Will Be Able To Do',
    parsed.user_outcome,
    '',
    '## Modular Tasks',
    ...parsed.tasks.map((t) => `- [ ] ${t}`),
    '',
  ].join('\n');

  await writeScratchFile('goal.md', parsed.goal_md);
  const mergedUserCtx = discoveryContext
    ? `${discoveryContext.trim()}\n\n${parsed.user_given_context_md}`
    : parsed.user_given_context_md;
  await writeScratchFile('user_given_context.md', mergedUserCtx);
  await writeScratchFile('handoff.md', handoffMd);
  await writeScratchFile('extracted_entities.md', parsed.extracted_entities_md);
  await writeScratchFile('relations.md', parsed.relations_md);
  await writeScratchFile('problem_faced.md', '# Problems Faced & Solutions\n');

  return {
    canProceed: true,
    userOutcome: parsed.user_outcome,
    methodology,
    assumptions: parsed.assumptions,
    tasks: parseHandoffTasks(handoffMd),
  };
}

export async function refineExpressPlan(
  client: LMStudioClient,
  modelId: string,
  userFeedback: string,
  signal: AbortSignal,
  onStatus?: (s: string, phase?: string) => void,
  methodology: MethodologyMode = 'standard'
): Promise<ExpressPlanOutcome> {
  onStatus?.('Updating plan with your feedback...', 'PLANNING');
  const goal = await readScratchFile('goal.md');
  const prefs = await readScratchFile('user_given_context.md');
  const handoff = await readScratchFile('handoff.md');

  const messages: ChatMessage[] = [
    {
      role: 'system',
      content: [
        'Update and expand the Express plan based on the user feedback. Keep tasks small, modular, and single-context-window.',
        'Be CONCISE: "user_outcome" must be 1-2 short sentences, and each task must be one short line naming target file(s).',
        'Return ONLY valid JSON: { "user_outcome": "...", "goal_md": "...", "user_given_context_md": "...", "tasks": ["..."] }',
      ].join('\n'),
    },
    {
      role: 'user',
      content: `Current Goal:\n${goal}\n\nCurrent Preferences:\n${prefs}\n\nCurrent Handoff:\n${handoff}\n\nUser Edit Request:\n${userFeedback}`,
    },
  ];

  const raw = await client.completeOnce(modelId, messages, signal);
  const parsed = parsePlannerJson(raw);

  const handoffMd = [
    '# Express Handoff Plan',
    '',
    '## What You Will Be Able To Do',
    parsed.user_outcome,
    '',
    '## Modular Tasks',
    ...parsed.tasks.map((t) => `- [ ] ${t}`),
    '',
  ].join('\n');

  if (parsed.goal_md) await writeScratchFile('goal.md', parsed.goal_md);
  if (parsed.user_given_context_md) {
    await writeScratchFile('user_given_context.md', parsed.user_given_context_md);
  }
  await writeScratchFile('handoff.md', handoffMd);

  return {
    canProceed: true,
    userOutcome: parsed.user_outcome,
    methodology,
    assumptions: parsed.assumptions,
    tasks: parseHandoffTasks(handoffMd),
  };
}

export async function runExpressWorkerLoop(
  client: LMStudioClient,
  diffProvider: DiffContentProvider,
  modelId: string,
  signal: AbortSignal,
  callbacks: ExpressCallbacks,
  methodology: MethodologyMode = 'standard'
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
    if (signal.aborted) {
      return { completed: completedCount, total: totalTasks, stoppedEarly: true, branchName, commitCount };
    }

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
      callbacks.onProgress({
        taskIndex: nextTask.index,
        totalTasks,
        title: nextTask.title,
        attempt,
      });

      const goal = await readScratchFile('goal.md');
      const userCtx = await readScratchFile('user_given_context.md');
      const problemsSlice = attempt > 1 || userGuidance ? await getRecentProblemsSlice(1400) : '';

      const workerPrompt = [
        'You are an Express Worker executing ONE modular task in a fresh context window.',
        'You have full autonomous tools. Read the exact target file(s) first, implement ONLY this task cleanly, and verify with get_diagnostics or run_terminal if relevant.',
        'If you need symbol/relationship details, read .studio_companion/scratch_pad/extracted_entities.md or relations.md on demand.',
        '',
        `=== GOAL ===\n${goal.slice(0, 1200)}`,
        userCtx ? `\n=== USER CONTEXT & PREFERENCES ===\n${userCtx.slice(0, 1000)}` : '',
        `\n=== CURRENT TASK (${nextTask.index + 1}/${totalTasks}) ===\n${nextTask.title}`,
        problemsSlice ? `\n=== RECENT PROBLEMS & FIXES ===\n${problemsSlice}` : '',
        userGuidance ? `\n=== USER GUIDANCE FOR RETRY ===\n${userGuidance}` : '',
      ]
        .filter(Boolean)
        .join('\n');

      const freshHistory: ChatMessage[] = [{ role: 'user', content: workerPrompt }];

      try {
        await runAgentLoop(
          client,
          diffProvider,
          modelId,
          'auto',
          freshHistory,
          signal,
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
          },
          methodology
        );

        await markHandoffTaskDone(nextTask.index, `Done on attempt ${attempt}`);
        if (branchName) {
          const committed = await commitExpressHandoff(
            `chore(express): step ${nextTask.index + 1}/${totalTasks} - ${nextTask.title.slice(0, 60)}`
          );
          if (committed) commitCount++;
        }
        if (attempt > 1) {
          await updateLastProblemSolution(
            userGuidance ? `Resolved with user guidance: ${userGuidance}` : `Resolved on retry attempt ${attempt}`
          );
        }
        taskSucceeded = true;
        completedCount++;
      } catch (err) {
        if (signal.aborted) {
          return { completed: completedCount, total: totalTasks, stoppedEarly: true, branchName, commitCount };
        }
        const errMsg = err instanceof Error ? err.message : String(err);
        await appendProblemFaced({
          taskTitle: nextTask.title,
          attempt,
          problem: errMsg,
        });

        if (attempt >= 3) {
          callbacks.onStatus('Escalated to user after 3 failed attempts.', 'ESCALATED');
          const decision = await callbacks.requestEscalation({
            taskTitle: nextTask.title,
            error: errMsg,
            attempts: attempt,
          });

          if (decision.action === 'stop') {
            return { completed: completedCount, total: totalTasks, stoppedEarly: true, branchName, commitCount };
          } else if (decision.action === 'skip') {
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

function parsePlannerJson(raw: string): {
  can_proceed: boolean;
  blocker_reason: string;
  user_outcome: string;
  assumptions: string[];
  goal_md: string;
  user_given_context_md: string;
  tasks: string[];
  extracted_entities_md: string;
  relations_md: string;
} {
  const withoutThink = raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  const cleaned = withoutThink
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```$/i, '')
    .trim();
  const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
  const candidate = jsonMatch ? jsonMatch[0] : cleaned;

  try {
    const obj = JSON.parse(candidate) as Record<string, unknown>;
    const tasks = Array.isArray(obj.tasks) ? obj.tasks.map(String).filter(Boolean) : [];
    const assumptions = Array.isArray(obj.assumptions)
      ? obj.assumptions.map(String).map((s) => s.trim()).filter(Boolean)
      : [];
    return {
      can_proceed: obj.can_proceed !== false,
      blocker_reason: String(obj.blocker_reason || ''),
      user_outcome: String(obj.user_outcome || 'Complete the requested modular implementation.'),
      assumptions,
      goal_md: String(obj.goal_md || '# Goal\nComplete the requested task.'),
      user_given_context_md: String(obj.user_given_context_md || '# User Preferences\nNone specified.'),
      tasks: tasks.length > 0 ? tasks : ['Implement the requested change and verify diagnostics.'],
      extracted_entities_md: String(obj.extracted_entities_md || '# Extracted Entities\n'),
      relations_md: String(obj.relations_md || '# Module Relations\n'),
    };
  } catch {
    return {
      can_proceed: true,
      blocker_reason: '',
      user_outcome: 'Complete the requested task in modular steps.',
      assumptions: [],
      goal_md: '# Goal\nComplete the requested task.',
      user_given_context_md: '# User Preferences\nNone specified.',
      tasks: ['Inspect relevant files and implement the requested change.'],
      extracted_entities_md: '# Extracted Entities\n',
      relations_md: '# Module Relations\n',
    };
  }
}


export async function summarizeExpressCompletion(
  client: LMStudioClient,
  modelId: string,
  touchedFiles: string[],
  signal: AbortSignal
): Promise<string> {
  const goal = await readScratchFile('goal.md');
  const handoff = await readScratchFile('handoff.md');
  const messages: ChatMessage[] = [
    {
      role: 'system',
      content: [
        'Summarize the completed Express run concisely in Markdown.',
        'Include two short sections:',
        '1. **What Was Done** (2-4 concise bullets of actual implemented changes)',
        '2. **How to Run / See It** (exact command, file to open, or verification steps)',
        'Keep it brief, accurate, and grounded only in the provided handoff and touched files.',
      ].join('\n'),
    },
    {
      role: 'user',
      content: `Goal:\n${goal.slice(0, 1000)}\n\nHandoff:\n${handoff.slice(0, 2000)}\n\nTouched Files:\n${touchedFiles.join('\n') || '(none)'}`,
    },
  ];
  try {
    return await client.completeOnce(modelId, messages, signal);
  } catch {
    return [
      '### What Was Done',
      ...touchedFiles.map((f) => `- Updated \`${f}\``),
      '',
      '### How to Run / See It',
      'Open the updated files in VS Code or run your project build/test command.',
    ].join('\n');
  }
}
