import * as fs from 'fs';
import * as path from 'path';

export interface ScannedFileInfo {
  relPath: string;
  relDir: string;
  fileName: string;
  lineCount: number;
  mtimeMs: number;
  size: number;
  imports: string[];
  exports: string[];
  preview: string;
}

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
      const ext = path.extname(entry.name).toLowerCase();
      if (!CODE_EXTS.has(ext)) continue;
      const fullPath = path.join(dir, entry.name);
      try {
        const stat = await fs.promises.stat(fullPath);
        if (stat.size > 256 * 1024) continue;
        const raw = await fs.promises.readFile(fullPath, 'utf8');
        const relPath = path.relative(rootDir, fullPath).replace(/\\/g, '/');
        const relDir = path.dirname(relPath).replace(/\\/g, '/');
        results.push({
          relPath,
          relDir: relDir === '.' ? '(root)' : relDir,
          fileName: entry.name,
          lineCount: raw ? raw.split('\n').length : 0,
          mtimeMs: Math.round(stat.mtimeMs),
          size: stat.size,
          imports: extractImports(raw),
          exports: extractExports(raw),
          preview: raw.split('\n').filter((l) => l.trim()).slice(0, 18).join('\n').slice(0, 900),
        });
        if (results.length % 12 === 0) await yieldEventLoop();
      } catch { /* Skip unreadable file */ }
    }
  };
  await walk(rootDir);
  return results;
}

function extractImports(raw: string): string[] {
  const found = new Set<string>();
  const patterns = [
    /from\s+['"](\.[^'"]+)['"]/g,
    /require\(\s*['"](\.[^'"]+)['"]\s*\)/g,
    /^(?:from|import)\s+([a-zA-Z0-9_.]+)/gm,
    /^(?:use|mod)\s+([a-zA-Z0-9_:]+)/gm,
  ];
  for (const re of patterns) {
    let m: RegExpExecArray | null;
    while ((m = re.exec(raw)) !== null && found.size < 8) {
      const val = m[1].trim();
      if (val) found.add(val);
    }
  }
  return Array.from(found);
}

function extractExports(raw: string): string[] {
  const found = new Set<string>();
  const patterns = [
    /export\s+(?:async\s+)?(?:function|class|const|let|type|interface|enum)\s+([A-Za-z0-9_]+)/g,
    /^(?:def|class)\s+([A-Za-z0-9_]+)/gm,
    /^pub\s+(?:async\s+)?(?:fn|struct|enum|trait|type)\s+([A-Za-z0-9_]+)/gm,
  ];
  for (const re of patterns) {
    let m: RegExpExecArray | null;
    while ((m = re.exec(raw)) !== null && found.size < 10) {
      if (m[1]) found.add(m[1]);
    }
  }
  return Array.from(found);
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
