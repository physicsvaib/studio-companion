import { LMStudioClient } from '../../infra/llm/client';
import { ChatMessage, getMessageTextContent } from '../../infra/llm/types';
import { estimateTextTokens } from './context';
import { resolveFastModel } from '../../core/config/contextConfig';
import { appendProblemFaced, readScratchFile, writeScratchFile } from '../../infra/storage/scratchpad';
import { CompactionResult, parseCompactionJson } from './compactorParser';

export { CompactionEntities, CompactionResult } from './compactorParser';

export function estimateHistoryTokens(messages: ChatMessage[]): number {
  let total = 0;
  for (const m of messages) {
    if (Array.isArray(m.content)) {
      for (const part of m.content) total += part.type === 'text' ? estimateTextTokens(part.text) : 512;
    } else {
      total += estimateTextTokens(m.content || '');
    }
    if (m.tool_calls) total += estimateTextTokens(JSON.stringify(m.tool_calls));
  }
  return total;
}

export async function compactConversation(
  client: LMStudioClient,
  modelId: string,
  history: ChatMessage[],
  customFocus?: string,
  signal?: AbortSignal
): Promise<{ newHistory: ChatMessage[]; result: CompactionResult } | null> {
  if (history.length < 2) return null;
  const tokensBefore = estimateHistoryTokens(history);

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

  const transcript = history
    .map((m) => {
      const body = getMessageTextContent(m.content).slice(0, 1500);
      const tc = m.tool_calls ? ` [ToolCalls: ${m.tool_calls.map((t) => t.function.name).join(', ')}]` : '';
      return `${m.role.toUpperCase()}${tc}: ${body}`;
    })
    .join('\n\n');

  const focusInstruction = customFocus ? `Pay special attention to: ${customFocus}.` : '';
  const targetModel = await resolveFastModel(modelId);
  const raw = await client.completeOnce(targetModel, [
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
  ], signal);

  const parsed = parseCompactionJson(raw);
  try {
    if (!existingGoal.trim() && parsed.goal_summary) await writeScratchFile('goal.md', `# Goal\n${parsed.goal_summary}\n`);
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
  } catch { /* Non-fatal */ }

  const anchorContent = [
    '[COMPACTED CONTEXT · Details saved in .studio_companion/scratch_pad/]',
    ...parsed.summary_lines.map((l, i) => `${i + 1}. ${l}`),
    `Entities: files=[${parsed.entities.files.join(', ') || 'none'}] symbols=[${parsed.entities.symbols.join(', ') || 'none'}] decisions=[${parsed.entities.decisions.join(', ') || 'none'}]`,
  ].join('\n');

  const newHistory: ChatMessage[] = [{ role: 'user', content: anchorContent }];
  return {
    newHistory,
    result: { entities: parsed.entities, summary_lines: parsed.summary_lines, compactedMessages: history.length, tokensBefore, tokensAfter: estimateHistoryTokens(newHistory) },
  };
}
export function emergencyTrimHistory(history: ChatMessage[], keepTail = 4): ChatMessage[] {
  if (history.length <= keepTail + 1) return history;
  const firstUser = history.find((m) => m.role === 'user');
  const tail = history.slice(-keepTail);
  const dropped = history.length - tail.length - (firstUser && !tail.includes(firstUser) ? 1 : 0);
  const out: ChatMessage[] = [];
  if (firstUser && !tail.includes(firstUser)) out.push(firstUser);
  out.push({ role: 'user', content: `[AUTO-COMPACTED ${dropped} older messages to prevent context overflow. Continue from the latest state.]` });
  return [...out, ...tail];
}

export async function compactOrTrimInPlace(
  client: LMStudioClient,
  modelId: string,
  history: ChatMessage[],
  messages: ChatMessage[],
  signal?: AbortSignal,
  force = false,
  effectiveMaxCtx = 32768,
  threshold = 0.75
): Promise<boolean> {
  if (history.length < 4 || signal?.aborted) return false;
  if (!force && estimateHistoryTokens(messages) < effectiveMaxCtx * threshold) return false;
  const compacted = await compactConversation(client, modelId, history, undefined, signal).catch(() => null);
  const next = compacted ? compacted.newHistory : emergencyTrimHistory(history);
  if (next.length >= history.length && !compacted) return false;
  history.splice(0, history.length, ...next);
  messages.splice(1, messages.length - 1, ...next);
  return true;
}
