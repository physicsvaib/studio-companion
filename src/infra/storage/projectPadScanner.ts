import * as fs from 'fs';
import * as path from 'path';
import { ScannedFileInfo, readScannedFileInfo } from './projectPadExtractors';

export type { ScannedFileInfo };

const IGNORED_DIRS = new Set([
  'node_modules', '.git', 'dist', 'out', 'build', 'target',
  '__pycache__', '.venv', 'venv', '.studio_companion', '.next', '.cache',
]);

const CODE_EXTS = new Set([
  '.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.py', '.rs', '.go', '.java',
  '.cs', '.cpp', '.c', '.h', '.hpp', '.rb', '.php', '.vue', '.svelte',
  '.css', '.scss', '.html', '.json', '.yaml', '.yml', '.toml', '.md',
]);

const yieldEventLoop = () => new Promise<void>((r) => setTimeout(r, 0));

export async function scanProjectCodeFiles(rootDir: string, maxFiles = 400, signal?: AbortSignal): Promise<ScannedFileInfo[]> {
  const results: ScannedFileInfo[] = [];
  const walk = async (dir: string): Promise<void> => {
    if (results.length >= maxFiles || signal?.aborted) return;
    let entries: fs.Dirent[];
    try { entries = await fs.promises.readdir(dir, { withFileTypes: true }); } catch { return; }
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      if (results.length >= maxFiles || signal?.aborted) break;
      if (entry.isDirectory()) {
        if (!IGNORED_DIRS.has(entry.name) && !entry.name.startsWith('.')) await walk(path.join(dir, entry.name));
        continue;
      }
      if (!entry.isFile()) continue;
      if (!CODE_EXTS.has(path.extname(entry.name).toLowerCase())) continue;
      const info = await readScannedFileInfo(rootDir, path.join(dir, entry.name), entry.name);
      if (!info) continue;
      results.push(info);
      if (results.length % 12 === 0) await yieldEventLoop();
    }
  };
  await walk(rootDir);
  return results;
}

export function splitDirectoryClusters(files: ScannedFileInfo[], maxPerPad = 18): Array<{ suffix: string; files: ScannedFileInfo[] }> {
  if (files.length <= maxPerPad) return [{ suffix: '', files }];
  const buckets = new Map<string, ScannedFileInfo[]>();
  for (const f of files) {
    const stem = f.fileName.replace(/\.[^.]+$/, '');
    const key = stem.split(/[-_.A-Z]/)[0]?.toLowerCase() || 'misc';
    const list = buckets.get(key) || [];
    list.push(f);
    buckets.set(key, list);
  }
  const clusters: Array<{ suffix: string; files: ScannedFileInfo[] }> = [];
  let current: ScannedFileInfo[] = [];
  let partIdx = 1;
  for (const list of buckets.values()) {
    if (current.length + list.length > maxPerPad && current.length > 0) {
      clusters.push({ suffix: `.part${partIdx++}`, files: current });
      current = [];
    }
    for (const f of list) {
      current.push(f);
      if (current.length >= maxPerPad) {
        clusters.push({ suffix: `.part${partIdx++}`, files: current });
        current = [];
      }
    }
  }
  if (current.length > 0) clusters.push({ suffix: `.part${partIdx}`, files: current });
  return clusters;
}

export function dirToPadSlug(relDir: string): string {
  if (relDir === '(root)') return 'root';
  return relDir.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'dir';
}
