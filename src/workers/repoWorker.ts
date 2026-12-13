import { parentPort } from 'worker_threads';
import * as fs from 'fs';
import * as path from 'path';
import { scanProjectCodeFiles } from '../infra/storage/projectPadScanner';

interface WorkerRequest {
  id: number;
  type: 'scanProject' | 'searchText';
  payload: Record<string, unknown>;
}

const IGNORED_DIRS = new Set([
  'node_modules', '.git', 'dist', 'out', 'build', 'target',
  '__pycache__', '.venv', 'venv', '.studio_companion', '.next', '.cache',
]);

async function searchTextInWorker(rootDir: string, query: string, extFilter?: string): Promise<string[]> {
  const hits: string[] = [];
  const walk = async (dir: string): Promise<void> => {
    if (hits.length >= 50) return;
    let entries: fs.Dirent[];
    try { entries = await fs.promises.readdir(dir, { withFileTypes: true }); } catch { return; }
    for (const entry of entries) {
      if (hits.length >= 50) break;
      if (entry.isDirectory()) {
        if (!IGNORED_DIRS.has(entry.name) && !entry.name.startsWith('.')) await walk(path.join(dir, entry.name));
        continue;
      }
      if (!entry.isFile()) continue;
      if (extFilter && !entry.name.endsWith(extFilter)) continue;
      const fullPath = path.join(dir, entry.name);
      try {
        const stat = await fs.promises.stat(fullPath);
        if (stat.size > 512 * 1024) continue;
        const text = await fs.promises.readFile(fullPath, 'utf8');
        if (!text.includes(query)) continue;
        const rel = path.relative(rootDir, fullPath).replace(/\\/g, '/');
        const lines = text.split('\n');
        for (let i = 0; i < lines.length && hits.length < 50; i++) {
          if (lines[i].includes(query)) hits.push(`${rel}:${i + 1}: ${lines[i].trim()}`);
        }
      } catch { /* ignore unreadable file */ }
    }
  };
  await walk(rootDir);
  return hits;
}

parentPort?.on('message', async (req: WorkerRequest) => {
  try {
    if (req.type === 'scanProject') {
      const files = await scanProjectCodeFiles(
        String(req.payload.rootDir || ''),
        Number(req.payload.maxFiles || 400)
      );
      parentPort?.postMessage({ id: req.id, ok: true, result: files });
      return;
    }
    if (req.type === 'searchText') {
      const hits = await searchTextInWorker(
        String(req.payload.rootDir || ''),
        String(req.payload.query || ''),
        req.payload.extFilter ? String(req.payload.extFilter) : undefined
      );
      parentPort?.postMessage({ id: req.id, ok: true, result: hits });
      return;
    }
    parentPort?.postMessage({ id: req.id, ok: false, error: `Unknown worker task: ${req.type}` });
  } catch (err) {
    parentPort?.postMessage({
      id: req.id,
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    });
  }
});
