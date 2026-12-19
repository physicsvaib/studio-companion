import type { AutocompleteMode, PersonaItem, SlashItem } from './autocompleteMenuDom';

export const SMART_MENTIONS = ['problems', 'diff', 'terminal'];

export function matchWorkspaceFiles(workspaceFiles: string[], query: string, limit = 12): string[] {
  const q = query.toLowerCase();
  const scored: Array<{ file: string; score: number }> = [];
  for (const m of SMART_MENTIONS) {
    if (!q || m.startsWith(q)) scored.push({ file: m, score: -1 });
  }
  for (const file of workspaceFiles) {
    const lower = file.toLowerCase();
    const base = (file.split('/').pop() || file).toLowerCase();
    if (!q) scored.push({ file, score: 1 });
    else if (base.startsWith(q)) scored.push({ file, score: 0 });
    else if (lower.startsWith(q)) scored.push({ file, score: 1 });
    else if (base.includes(q)) scored.push({ file, score: 2 });
    else if (lower.includes(q)) scored.push({ file, score: 3 });
  }
  scored.sort((a, b) => a.score - b.score || a.file.length - b.file.length || a.file.localeCompare(b.file));
  return scored.slice(0, limit).map((s) => s.file);
}

export interface AutocompleteMatchResult {
  mode: AutocompleteMode;
  range: { start: number; end: number };
  slashMatches: SlashItem[];
  hashMatches: PersonaItem[];
  atMatches: string[];
}

export function resolveAutocompleteMatch(
  before: string,
  caret: number,
  slashCommands: SlashItem[],
  personas: PersonaItem[],
  workspaceFiles: string[]
): AutocompleteMatchResult | null {
  if (before.startsWith('/') && !/\s/.test(before)) {
    const q = before.slice(1).toLowerCase();
    const slashMatches = slashCommands.filter((s) => s.cmd.trim().slice(1).toLowerCase().startsWith(q));
    return slashMatches.length ? { mode: 'slash', range: { start: 0, end: caret }, slashMatches, hashMatches: [], atMatches: [] } : null;
  }
  const hashMatch = before.match(/(?:^|\s)#([^\s#]*)$/);
  if (hashMatch) {
    const q = hashMatch[1].toLowerCase();
    const hashMatches = personas.filter((p) => !q || p.id.toLowerCase().includes(q) || p.name.toLowerCase().includes(q)).slice(0, 12);
    return hashMatches.length ? { mode: 'hash', range: { start: before.lastIndexOf('#'), end: caret }, slashMatches: [], hashMatches, atMatches: [] } : null;
  }
  const atMatch = before.match(/(?:^|\s)@([^\s@]*)$/);
  if (!atMatch) return null;
  const atMatches = matchWorkspaceFiles(workspaceFiles, atMatch[1], 12);
  return atMatches.length ? { mode: 'at', range: { start: before.lastIndexOf('@'), end: caret }, slashMatches: [], hashMatches: [], atMatches } : null;
}

export function resolveInsertedToken(
  mode: AutocompleteMode,
  idx: number,
  slashMatches: SlashItem[],
  hashMatches: PersonaItem[],
  atMatches: string[],
  onAttachPath: (filePath: string) => void
): string | null {
  if (mode === 'slash') return slashMatches[idx]?.cmd ?? null;
  if (mode === 'hash') {
    const chosen = hashMatches[idx];
    return chosen ? `#${chosen.id} ` : null;
  }
  const chosen = atMatches[idx];
  if (!chosen) return null;
  if (!SMART_MENTIONS.includes(chosen)) onAttachPath(chosen);
  return `@${chosen} `;
}
