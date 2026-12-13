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

function normalizeFourLines(lines: string[]): string[] {
  const defaults = [
    'Goal: Continue assisting with the active workspace task.',
    'Completed: Prior turns have been condensed into working context.',
    'Blockers: None explicitly recorded.',
    'Next: Address the latest user request.',
  ];
  return defaults.map((d, i) => lines[i] || d);
}

export function parseCompactionJson(raw: string): {
  entities: CompactionEntities;
  summary_lines: string[];
  goal_summary: string;
  new_problem_fix: string;
} {
  const withoutThink = raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  const unfenced = withoutThink.replace(/^```(?:json)?\s*/i, '').replace(/```$/i, '').trim();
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
        ? obj.entities!.commands_and_errors.map(String).slice(0, 8) : [],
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
    const lines = unfenced.split('\n').map((l) => l.replace(/^[-*\d.)\s]+/, '').trim()).filter(Boolean);
    return {
      entities: { files: [], symbols: [], commands_and_errors: [], decisions: [] },
      summary_lines: normalizeFourLines(lines),
      goal_summary: '',
      new_problem_fix: '',
    };
  }
}
