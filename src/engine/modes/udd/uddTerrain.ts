import { UddCheckItem, UddTerrain } from './uddPrompt';

function toCleanText(v: unknown): string {
  if (typeof v === 'string') return v.trim();
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  if (Array.isArray(v)) return v.map(toCleanText).filter(Boolean).join('; ');
  if (v && typeof v === 'object') {
    const rec = v as Record<string, unknown>;
    const head = rec.name ?? rec.title ?? rec.concept ?? rec.topic;
    const body = rec.description ?? rec.why ?? rec.detail ?? rec.explanation ?? rec.summary;
    if (head && body) return `${toCleanText(head)} — ${toCleanText(body)}`;
    return Object.entries(rec).map(([k, val]) => `${k}: ${toCleanText(val)}`).filter(Boolean).join('; ');
  }
  return '';
}

export function parseUddTerrain(raw: string): UddTerrain | null {
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start === -1 || end <= start) return null;
  try {
    const obj = JSON.parse(raw.slice(start, end + 1)) as Partial<UddTerrain>;
    if (!obj || typeof obj.goal !== 'string' || !Array.isArray(obj.checks)) return null;
    const checks: UddCheckItem[] = obj.checks
      .filter((c): c is UddCheckItem => Boolean(c && typeof c.concept === 'string' && typeof c.question === 'string' && Array.isArray(c.options) && c.options.length >= 2))
      .slice(0, 3)
      .map((c) => ({
        concept: c.concept.trim(),
        question: c.question.trim(),
        options: c.options.slice(0, 3).map((o) => toCleanText(o)),
        answerIndex: Math.max(0, Math.min(2, Number(c.answerIndex) || 0)),
        whyUseful: toCleanText(c.whyUseful),
        distractorHint: toCleanText(c.distractorHint),
        searchQuery: toCleanText(c.searchQuery) || `${c.concept} tutorial official docs`,
      }));
    return {
      goal: obj.goal.trim(),
      understoodIntent: toCleanText(obj.understoodIntent) || obj.goal.trim(),
      inputsOutputs: toCleanText(obj.inputsOutputs),
      constraints: toCleanText(obj.constraints),
      pieces: Array.isArray(obj.pieces) ? obj.pieces.map(toCleanText).filter(Boolean).slice(0, 6) : [],
      stackFoundations: Array.isArray(obj.stackFoundations) ? obj.stackFoundations.map(toCleanText).filter(Boolean).slice(0, 5) : [],
      discoveryPuzzle: toCleanText(obj.discoveryPuzzle),
      checks,
    };
  } catch (err) {
    void err;
    return null;
  }
}

export function formatTerrainBrief(t: UddTerrain): string {
  const pieces = t.pieces.map((p) => `- ${p}`).join('\n');
  const stack = t.stackFoundations.map((s) => `- ${s}`).join('\n');
  return [
    `**Where we're headed:** ${t.goal}`,
    `**Intent I understood:** ${t.understoodIntent}`,
    t.inputsOutputs ? `**I/O shape:** ${t.inputsOutputs}` : '',
    t.constraints ? `**Constraints to watch:** ${t.constraints}` : '',
    pieces ? `**How this splits cleanly:**\n${pieces}` : '',
    stack ? `**Worth knowing on this stack (beyond just this task):**\n${stack}` : '',
    t.discoveryPuzzle ? `**Quick puzzle before we name anything:** ${t.discoveryPuzzle}` : '',
  ].filter(Boolean).join('\n\n');
}
