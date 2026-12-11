import { LMStudioClient } from '../lmstudio/client';
import { ChatMessage, getMessageTextContent } from '../lmstudio/types';
import { estimateTextTokens } from './context';
import { appendProblemFaced, readScratchFile, writeScratchFile } from './scratchpad';

export interface CompactionEntities {
  files: string[];
  symbols: string[];
  commands_and_errors: string[];
  decisions: string[];
}

export interface CompactionResult {
  entities: CompactionEntities;
  summary_lines: string[];
  compactedMessages: number;
  tokensBefore: number;
  tokensAfter: number;
}

export function estimateHistoryTokens(messages: ChatMessage[]): number {
  let total = 0;
  for (const m of messages) {
    if (Array.isArray(m.content)) {
      for (const part of m.content) {
        total += part.type === 'text' ? estimateTextTokens(part.text) : 512;
      }
    } else {
      total += estimateTextTokens(m.content || '');
    }
    if (m.tool_calls) {
      total += estimateTextTokens(JSON.stringify(m.tool_calls));
    }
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
  ]
    .filter(Boolean)
    .join('\n\n');

  const transcript = history
    .map((m) => {
      const role = m.role.toUpperCase();
      const body = getMessageTextContent(m.content).slice(0, 1500);
      const tc = m.tool_calls ? ` [ToolCalls: ${m.tool_calls.map((t) => t.function.name).join(', ')}]` : '';
      return `${role}${tc}: ${body}`;
    })
    .join('\n\n');

  const focusInstruction = customFocus ? `Pay special attention to: ${customFocus}.` : '';

  const compactionPrompt: ChatMessage[] = [
    {
      role: 'system',
      content: [
        'You are a precision conversation compactor for a coding agent.',
        'Compress the entire conversation into a tiny, ultra-dense state representation using .studio_companion/scratch_pad/ as reference.',
        'Return ONLY valid JSON (no <think> tags, no markdown fences, no extra text) with this exact schema:',
        '{',
        '  "entities": {',
        '    "files": ["path/to/file (created|edited|read)"],',
        '    "symbols": ["SymbolName"],',
        '    "commands_and_errors": ["cmd or error"],',
        '    "decisions": ["key decision"]',
        '  },',
        '  "summary_lines": [',
        '    "Goal: ...",',
        '    "Completed: ...",',
        '    "Blockers: ...",',
        '    "Next: ..."',
        '  ],',
        '  "goal_summary": "1 sentence overall goal",',
        '  "new_problem_fix": ""',
        '}',
        'summary_lines MUST be exactly 4 short single-line strings. Keep entities concise (max 8 per array).',
        focusInstruction,
      ]
        .filter(Boolean)
        .join('\n'),
    },
    {
      role: 'user',
      content: [
        scratchRef ? `=== SCRATCHPAD REFERENCE ===\n${scratchRef}\n` : '',
        `=== CONVERSATION TO COMPACT ===\n${transcript}`,
      ]
        .filter(Boolean)
        .join('\n'),
    },
  ];

  const raw = await client.completeOnce(modelId, compactionPrompt, signal);
  const parsed = parseCompactionJson(raw);

  // Persist full details to .studio_companion/scratch_pad/
  try {
    if (!existingGoal.trim() && parsed.goal_summary) {
      await writeScratchFile('goal.md', `# Goal\n${parsed.goal_summary}\n`);
    }

    const entitiesMd = [
      '# Extracted Entities',
      '',
      '## Files',
      ...(parsed.entities.files.length ? parsed.entities.files.map((f) => `- ${f}`) : ['- none']),
      '',
      '## Symbols',
      ...(parsed.entities.symbols.length ? parsed.entities.symbols.map((s) => `- ${s}`) : ['- none']),
      '',
      '## Commands & Errors',
      ...(parsed.entities.commands_and_errors.length
        ? parsed.entities.commands_and_errors.map((c) => `- ${c}`)
        : ['- none']),
      '',
      '## Decisions',
      ...(parsed.entities.decisions.length ? parsed.entities.decisions.map((d) => `- ${d}`) : ['- none']),
      '',
    ].join('\n');
    await writeScratchFile('extracted_entities.md', entitiesMd);

    const summaryMd = [
      '# Compaction Summary',
      '',
      ...parsed.summary_lines.map((l, i) => `${i + 1}. ${l}`),
      '',
    ].join('\n');
    await writeScratchFile('compaction_summary.md', summaryMd);

    if (parsed.new_problem_fix) {
      await appendProblemFaced({
        taskTitle: 'Compacted Session',
        attempt: 1,
        problem: parsed.new_problem_fix,
        solution: 'Recorded during compaction',
      });
    }
  } catch {
    // Non-fatal if workspace folder isn't open
  }

  // Replace entire chat history with ONLY the ultra-thin anchor (~150-250 tokens)
  const anchorContent = [
    '[COMPACTED CONTEXT · Details saved in .studio_companion/scratch_pad/]',
    ...parsed.summary_lines.map((l, i) => `${i + 1}. ${l}`),
    `Entities: files=[${parsed.entities.files.join(', ') || 'none'}] symbols=[${parsed.entities.symbols.join(', ') || 'none'}] decisions=[${parsed.entities.decisions.join(', ') || 'none'}]`,
  ].join('\n');

  const newHistory: ChatMessage[] = [{ role: 'user', content: anchorContent }];
  const tokensAfter = estimateHistoryTokens(newHistory);

  return {
    newHistory,
    result: {
      entities: parsed.entities,
      summary_lines: parsed.summary_lines,
      compactedMessages: history.length,
      tokensBefore,
      tokensAfter,
    },
  };
}

function parseCompactionJson(raw: string): {
  entities: CompactionEntities;
  summary_lines: string[];
  goal_summary: string;
  new_problem_fix: string;
} {
  // Strip <think>...</think> reasoning blocks and markdown code fences before extracting JSON
  const withoutThink = raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  const unfenced = withoutThink
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```$/i, '')
    .trim();

  const jsonMatch = unfenced.match(/\{[\s\S]*\}/);
  const candidate = jsonMatch ? jsonMatch[0] : unfenced;

  try {
    const obj = JSON.parse(candidate) as {
      entities?: Partial<CompactionEntities>;
      summary_lines?: unknown;
      goal_summary?: unknown;
      new_problem_fix?: unknown;
    };
    const entities: CompactionEntities = {
      files: Array.isArray(obj.entities?.files) ? obj.entities!.files.map(String).slice(0, 10) : [],
      symbols: Array.isArray(obj.entities?.symbols) ? obj.entities!.symbols.map(String).slice(0, 10) : [],
      commands_and_errors: Array.isArray(obj.entities?.commands_and_errors)
        ? obj.entities!.commands_and_errors.map(String).slice(0, 8)
        : [],
      decisions: Array.isArray(obj.entities?.decisions) ? obj.entities!.decisions.map(String).slice(0, 8) : [],
    };
    const rawLines = Array.isArray(obj.summary_lines) ? obj.summary_lines.map(String) : [];
    return {
      entities,
      summary_lines: normalizeFourLines(rawLines),
      goal_summary: typeof obj.goal_summary === 'string' ? obj.goal_summary.trim() : '',
      new_problem_fix: typeof obj.new_problem_fix === 'string' ? obj.new_problem_fix.trim() : '',
    };
  } catch {
    const lines = unfenced
      .split('\n')
      .map((l) => l.replace(/^[-*\d.)\s]+/, '').trim())
      .filter(Boolean);
    return {
      entities: { files: [], symbols: [], commands_and_errors: [], decisions: [] },
      summary_lines: normalizeFourLines(lines),
      goal_summary: '',
      new_problem_fix: '',
    };
  }
}

function normalizeFourLines(lines: string[]): string[] {
  const defaults = [
    'Goal: Continue assisting with the active workspace task.',
    'Completed: Prior turns have been condensed into working context.',
    'Blockers: None explicitly recorded.',
    'Next: Address the latest user request.',
  ];
  return defaults.map((d, i) => lines[i] || d);
}
