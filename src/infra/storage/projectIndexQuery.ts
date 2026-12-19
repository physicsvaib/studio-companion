import { ProjectIndexEntry } from './projectIndexStore';

const QUERY_STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'are', 'was', 'were', 'have', 'has', 'had',
  'will', 'would', 'should', 'could', 'you', 'your', 'our', 'can', 'not', 'all', 'project', 'file',
  'files', 'code', 'find', 'search', 'list', 'show', 'check', 'where', 'what', 'how', 'why', 'which',
]);

export function scoreProjectIndexEntries(
  entries: ProjectIndexEntry[],
  queryText: string,
  limit = 25
): Array<{ entry: ProjectIndexEntry; score: number }> {
  if (entries.length === 0) return [];
  const rawTokens = queryText.toLowerCase().match(/[a-z0-9_./-]{2,}/g) || [];
  const tokens = Array.from(new Set(
    rawTokens.flatMap((t) => [t, ...t.split(/[./_-]+/)]).filter((t) => t.length >= 2 && !QUERY_STOPWORDS.has(t))
  )).slice(0, 16);

  if (tokens.length === 0) return entries.slice(0, limit).map((entry) => ({ entry, score: 0 }));

  const scored = entries.map((entry) => {
    const lowPath = entry.relPath.toLowerCase();
    const lowName = entry.fileName.toLowerCase();
    const lowExports = entry.exports.join(' ').toLowerCase();
    const lowImports = entry.imports.join(' ').toLowerCase();
    let score = 0;
    for (const t of tokens) {
      if (lowName === t || lowName.startsWith(`${t}.`)) score += 6;
      else if (lowPath.includes(t)) score += t.includes('.') || t.includes('/') ? 4 : 2;
      if (lowExports.includes(t)) score += 3;
      if (lowImports.includes(t)) score += 1;
    }
    return { entry, score };
  });

  scored.sort((a, b) => b.score - a.score || a.entry.relPath.localeCompare(b.entry.relPath));
  return scored.slice(0, limit);
}
