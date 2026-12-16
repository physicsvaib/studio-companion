import type { ProjectIndexEntry } from './projectIndex';

export function formatProjectIndexMarkdown(entries: ProjectIndexEntry[]): string {
  const byDir = new Map<string, ProjectIndexEntry[]>();
  for (const e of entries) {
    const dir = e.relDir || '.';
    const list = byDir.get(dir) ?? [];
    list.push(e);
    byDir.set(dir, list);
  }

  const dirs = Array.from(byDir.keys()).sort((a, b) => a.localeCompare(b));
  const lines: string[] = [
    '# Project File Index (.studio_companion/scratch_pad/project_index/_index.md)',
    '',
    `Indexed ${entries.length} file(s) across ${dirs.length} folder(s). Use \`read_file\` or \`search_text\` on exact paths below instead of broad \`list_files\` sweeps.`,
    '',
    '## Directory Tree',
  ];

  for (const dir of dirs) {
    const files = byDir.get(dir) || [];
    lines.push(`- **${dir === '.' ? '(root)' : `${dir}/`}** (${files.length})`);
    for (const e of files) {
      const exp = e.exports.length ? ` · exports: \`${e.exports.slice(0, 5).join('`, `')}\`` : '';
      const imp = e.imports.length ? ` · imports: \`${e.imports.slice(0, 3).join('`, `')}\`` : '';
      lines.push(`  - \`${e.fileName}\` (\`${e.relPath}\`, ${e.lineCount}L)${exp}${imp}`);
    }
  }
  return lines.join('\n') + '\n';
}
