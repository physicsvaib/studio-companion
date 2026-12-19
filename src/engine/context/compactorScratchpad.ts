import { logWarn } from '../../core/logging/logger';
import { ChatMessage, getMessageTextContent } from '../../infra/llm/types';
import { appendProblemFaced, readScratchFile, writeScratchFile } from '../../infra/storage/scratchpad';
import { CompactionResult } from './compactorParser';

export interface CompactionScratchRef {
  existingGoal: string;
  scratchRef: string;
}

export async function loadCompactionScratchRef(): Promise<CompactionScratchRef> {
  const [existingGoal, existingEntities, existingProblems] = await Promise.all([
    readScratchFile('goal.md'),
    readScratchFile('extracted_entities.md'),
    readScratchFile('problem_faced.md'),
  ]);
  const scratchRef = [
    existingGoal ? `Existing goal.md:\n${existingGoal.slice(0, 600)}` : '',
    existingEntities ? `Existing extracted_entities.md:\n${existingEntities.slice(0, 600)}` : '',
    existingProblems ? `Existing problem_faced.md:\n${existingProblems.slice(-600)}` : '',
  ].filter(Boolean).join('\n\n');
  return { existingGoal, scratchRef };
}

export function buildCompactionMessages(history: ChatMessage[], scratchRef: string, customFocus?: string): ChatMessage[] {
  const transcript = history
    .map((m) => {
      const body = getMessageTextContent(m.content).slice(0, 1500);
      const tc = m.tool_calls ? ` [ToolCalls: ${m.tool_calls.map((t) => t.function.name).join(', ')}]` : '';
      return `${m.role.toUpperCase()}${tc}: ${body}`;
    })
    .join('\n\n');
  const focusInstruction = customFocus ? `Pay special attention to: ${customFocus}.` : '';
  return [
    {
      role: 'system',
      content: [
        'You are a precision conversation compactor for a coding agent.',
        'Compress the entire conversation into a tiny, ultra-dense state representation using .studio_companion/scratch_pad/ as reference.',
        'Return ONLY valid JSON (no <think> tags, no markdown fences): { "entities": { "files": [], "symbols": [], "commands_and_errors": [], "decisions": [] }, "summary_lines": ["Goal: ...", "Completed: ...", "Blockers: ...", "Next: ..."], "goal_summary": "...", "new_problem_fix": "" }',
        'summary_lines MUST be exactly 4 short single-line strings. Keep entities concise (max 8 per array).',
        focusInstruction,
      ].filter(Boolean).join('\n'),
    },
    {
      role: 'user',
      content: [scratchRef ? `=== SCRATCHPAD REFERENCE ===\n${scratchRef}\n` : '', `=== CONVERSATION TO COMPACT ===\n${transcript}`].filter(Boolean).join('\n'),
    },
  ];
}

export async function persistCompactionScratchpad(
  existingGoal: string,
  parsed: ReturnType<typeof import('./compactorParser').parseCompactionJson>
): Promise<void> {
  try {
    if (!existingGoal.trim() && parsed.goal_summary) {
      await writeScratchFile('goal.md', `# Goal\n${parsed.goal_summary}\n`);
    }
    const entitiesMd = [
      '# Extracted Entities', '',
      '## Files', ...(parsed.entities.files.length ? parsed.entities.files.map((f) => `- ${f}`) : ['- none']), '',
      '## Symbols', ...(parsed.entities.symbols.length ? parsed.entities.symbols.map((s) => `- ${s}`) : ['- none']), '',
      '## Commands & Errors', ...(parsed.entities.commands_and_errors.length ? parsed.entities.commands_and_errors.map((c) => `- ${c}`) : ['- none']), '',
      '## Decisions', ...(parsed.entities.decisions.length ? parsed.entities.decisions.map((d) => `- ${d}`) : ['- none']), '',
    ].join('\n');
    await writeScratchFile('extracted_entities.md', entitiesMd);
    await writeScratchFile('compaction_summary.md', ['# Compaction Summary', '', ...parsed.summary_lines.map((l, i) => `${i + 1}. ${l}`), ''].join('\n'));
    if (parsed.new_problem_fix) {
      await appendProblemFaced({ taskTitle: 'Compacted Session', attempt: 1, problem: parsed.new_problem_fix, solution: 'Recorded during compaction' });
    }
  } catch (err) {
    logWarn('Compactor', 'Non-fatal scratchpad write error during compaction', err);
  }
}

export function buildCompactionAnchor(parsed: Pick<CompactionResult, 'entities' | 'summary_lines'>): string {
  return [
    '[COMPACTED CONTEXT · Details saved in .studio_companion/scratch_pad/]',
    ...parsed.summary_lines.map((l, i) => `${i + 1}. ${l}`),
    `Entities: files=[${parsed.entities.files.join(', ') || 'none'}] symbols=[${parsed.entities.symbols.join(', ') || 'none'}] decisions=[${parsed.entities.decisions.join(', ') || 'none'}]`,
  ].join('\n');
}
