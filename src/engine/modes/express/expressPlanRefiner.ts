import { LMStudioClient } from '../../../infra/llm/client';
import { MethodologyMode } from '../../../infra/llm/types';
import { parseHandoffTasks, readScratchFile, writeScratchFile } from '../../../infra/storage/scratchpad';
import { ExpressPlanOutcome, parsePlannerJson } from './expressTypes';

export async function writeExpressPlanScratchpad(
  parsed: ReturnType<typeof parsePlannerJson>,
  discoveryContext: string
): Promise<string> {
  const handoffMd = [
    '# Express Handoff Plan', '',
    '## What You Will Be Able To Do', parsed.user_outcome, '',
    '## Modular Tasks', ...parsed.tasks.map((t) => `- [ ] ${t}`), '',
  ].join('\n');
  await writeScratchFile('goal.md', parsed.goal_md);
  await writeScratchFile('user_given_context.md', discoveryContext ? `${discoveryContext.trim()}\n\n${parsed.user_given_context_md}` : parsed.user_given_context_md);
  await writeScratchFile('handoff.md', handoffMd);
  await writeScratchFile('extracted_entities.md', parsed.extracted_entities_md);
  await writeScratchFile('relations.md', parsed.relations_md);
  await writeScratchFile('problem_faced.md', '# Problems Faced & Solutions\n');
  return handoffMd;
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
  const [goal, prefs, handoff] = await Promise.all([
    readScratchFile('goal.md'),
    readScratchFile('user_given_context.md'),
    readScratchFile('handoff.md'),
  ]);

  const raw = await client.completeOnce(modelId, [
    {
      role: 'system',
      content: [
        'Update and expand the Express plan based on the user feedback. Keep tasks small, modular, and single-context-window.',
        'Be CONCISE: "user_outcome" must be 1-2 short sentences, and each task must be one short line naming target file(s).',
        'Return ONLY valid JSON: { "user_outcome": "...", "goal_md": "...", "user_given_context_md": "...", "tasks": ["..."] }',
      ].join('\n'),
    },
    { role: 'user', content: `Current Goal:\n${goal}\n\nCurrent Preferences:\n${prefs}\n\nCurrent Handoff:\n${handoff}\n\nUser Edit Request:\n${userFeedback}` },
  ], signal);
  const parsed = parsePlannerJson(raw);

  const handoffMd = ['# Express Handoff Plan', '', '## What You Will Be Able To Do', parsed.user_outcome, '', '## Modular Tasks', ...parsed.tasks.map((t) => `- [ ] ${t}`), ''].join('\n');
  if (parsed.goal_md) await writeScratchFile('goal.md', parsed.goal_md);
  if (parsed.user_given_context_md) await writeScratchFile('user_given_context.md', parsed.user_given_context_md);
  await writeScratchFile('handoff.md', handoffMd);

  return { canProceed: true, userOutcome: parsed.user_outcome, methodology, assumptions: parsed.assumptions, tasks: parseHandoffTasks(handoffMd) };
}

export async function summarizeExpressCompletion(
  client: LMStudioClient,
  modelId: string,
  touchedFiles: string[],
  signal: AbortSignal
): Promise<string> {
  const [goal, handoff] = await Promise.all([readScratchFile('goal.md'), readScratchFile('handoff.md')]);
  try {
    return await client.completeOnce(modelId, [
      {
        role: 'system',
        content: [
          'Summarize the completed Express run concisely in Markdown.',
          'Include two short sections: 1. **What Was Done** (2-4 concise bullets) 2. **How to Run / See It** (exact command or file to open).',
          'Keep it brief, accurate, and grounded only in the provided handoff and touched files.',
        ].join('\n'),
      },
      { role: 'user', content: `Goal:\n${goal.slice(0, 1000)}\n\nHandoff:\n${handoff.slice(0, 2000)}\n\nTouched Files:\n${touchedFiles.join('\n') || '(none)'}` },
    ], signal);
  } catch {
    return ['### What Was Done', ...touchedFiles.map((f) => `- Updated \`${f}\``), '', '### How to Run / See It', 'Open the updated files in VS Code or run your project build/test command.'].join('\n');
  }
}
