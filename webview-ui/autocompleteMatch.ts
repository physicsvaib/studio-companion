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
