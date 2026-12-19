import * as fs from 'fs';
import * as path from 'path';
import { getActiveWorkspaceRootPath } from './workspaceRoot';
import { ScannedFileInfo, dirToPadSlug, splitDirectoryClusters } from './projectPadScanner';
import { ManifestEntry, buildFallbackSummary } from './projectPadSummarizer';

export const PAD_REL = ['.studio_companion', 'scratch_pad', 'project_pad'];

let cachedPadIdx: { path: string; at: number; text: string } | null = null;

export function setCachedPadIndex(idxPath: string, text: string): void {
  cachedPadIdx = { path: idxPath, at: Date.now(), text };
}

export function readProjectPadIndexSync(): string {
  const root = getActiveWorkspaceRootPath();
  if (!root) return '';
  const idxPath = path.join(root, ...PAD_REL, '_index.md');
  const now = Date.now();
  if (cachedPadIdx && cachedPadIdx.path === idxPath && now - cachedPadIdx.at < 2000) return cachedPadIdx.text;
  try {
    const text = fs.existsSync(idxPath) ? fs.readFileSync(idxPath, 'utf8').trim() : '';
    cachedPadIdx = { path: idxPath, at: now, text };
    return text;
  } catch {
    return '';
  }
}

export async function writeDirectoryPads(
  padDir: string,
  scanned: ScannedFileInfo[],
  manifest: Record<string, ManifestEntry>,
  dirtyDirs: Set<string>,
  isFirstInit: boolean
): Promise<{ indexRows: string[]; writtenPads: Set<string>; dirCount: number }> {
  const byDir = new Map<string, ScannedFileInfo[]>();
  for (const f of scanned) {
    const list = byDir.get(f.relDir) || [];
    list.push(f);
    byDir.set(f.relDir, list);
  }

  const indexRows: string[] = [];
  const writtenPads = new Set<string>();
  const sortedDirs = Array.from(byDir.entries()).sort((a, b) => a[0].localeCompare(b[0]));

  for (const [relDir, files] of sortedDirs) {
    const slug = dirToPadSlug(relDir);
    const clusters = splitDirectoryClusters(files);
    for (const cluster of clusters) {
      const padFile = `${slug}${cluster.suffix}.md`;
      writtenPads.add(padFile);
      const lines = [
        `# Directory: ${relDir}${cluster.suffix ? ` (${cluster.suffix.slice(1)})` : ''}`,
        '',
        `Intent: Holds ${cluster.files.length} module(s) under \`${relDir}\`. Read individual files only when editing them.`,
        '',
      ];
      for (const f of cluster.files) {
        const entry = manifest[f.relPath];
        if (entry) entry.padFile = padFile;
        const summary = entry?.summary || buildFallbackSummary(f);
        lines.push(`- **${f.fileName}** (${f.lineCount}L) — ${summary}`);
        if (f.exports.length) lines.push(`  - Exports: \`${f.exports.slice(0, 6).join('`, `')}\``);
        if (f.imports.length) lines.push(`  - Calls: \`${f.imports.slice(0, 6).join('`, `')}\``);
      }
      const padOutPath = path.join(padDir, padFile);
      if (isFirstInit || dirtyDirs.has(relDir) || !fs.existsSync(padOutPath)) {
        await fs.promises.writeFile(padOutPath, lines.join('\n') + '\n', 'utf8');
      }
    }
    const padRefs = clusters.map((c) => `\`${slug}${c.suffix}.md\``).join(', ');
    indexRows.push(`- **${relDir}** (${files.length} files) → ${padRefs}`);
  }

  return { indexRows, writtenPads, dirCount: byDir.size };
}
