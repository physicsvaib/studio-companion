import * as fs from 'fs';
import * as path from 'path';
import { getActiveWorkspaceRootPath } from './workspaceRoot';
import { ScannedFileInfo, scanProjectCodeFiles } from './projectPadScanner';
import { runRepoWorkerTask } from '../platform/workerBridge';
import { logInfo } from '../../core/logging/logger';
import { formatProjectIndexMarkdown } from './projectIndexTree';

export interface ProjectIndexEntry {
  relPath: string;
  relDir: string;
  fileName: string;
  lineCount: number;
  size: number;
  mtimeMs: number;
  exports: string[];
  imports: string[];
}

export interface ProjectIndexStats {
  totalFiles: number;
  added: number;
  updated: number;
  removed: number;
  entries: ProjectIndexEntry[];
}

const INDEX_REL = ['.studio_companion', 'scratch_pad', 'project_index'];
const QUERY_STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'are', 'was', 'were', 'have', 'has', 'had',
  'will', 'would', 'should', 'could', 'you', 'your', 'our', 'can', 'not', 'all', 'project', 'file',
  'files', 'code', 'find', 'search', 'list', 'show', 'check', 'where', 'what', 'how', 'why', 'which',
]);

let cachedIndex: { root: string; at: number; entries: ProjectIndexEntry[] } | null = null;

function getIndexDirPath(): string | null {
  const root = getActiveWorkspaceRootPath();
  return root ? path.join(root, ...INDEX_REL) : null;
}

export function readProjectIndexEntriesSync(): ProjectIndexEntry[] {
  const root = getActiveWorkspaceRootPath();
  const dir = getIndexDirPath();
  if (!root || !dir) return [];
  const now = Date.now();
  if (cachedIndex && cachedIndex.root === root && now - cachedIndex.at < 2000) return cachedIndex.entries;
  const manifestPath = path.join(dir, 'files.json');
  try {
    if (!fs.existsSync(manifestPath)) return [];
    const parsed = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as Record<string, ProjectIndexEntry>;
    const entries = Object.values(parsed).sort((a, b) => a.relPath.localeCompare(b.relPath));
    cachedIndex = { root, at: now, entries };
    return entries;
  } catch {
    return [];
  }
}

export async function runProjectIndex(signal?: AbortSignal): Promise<ProjectIndexStats> {
  const root = getActiveWorkspaceRootPath();
  if (!root) throw new Error('Open a workspace folder to run /project_index.');
  const dir = path.join(root, ...INDEX_REL);
  await fs.promises.mkdir(dir, { recursive: true });
  const manifestPath = path.join(dir, 'files.json');
  const indexMdPath = path.join(dir, '_index.md');

  let existing: Record<string, ProjectIndexEntry> = {};
  try {
    if (fs.existsSync(manifestPath)) existing = JSON.parse(await fs.promises.readFile(manifestPath, 'utf8'));
  } catch { existing = {}; }

  const workerScanned = await runRepoWorkerTask<ScannedFileInfo[]>('scanProject', { rootDir: root, maxFiles: 600 });
  const scanned = workerScanned ?? (await scanProjectCodeFiles(root, 600, signal));
  const activeSet = new Set(scanned.map((f) => f.relPath));

  let added = 0;
  let updated = 0;
  let removed = 0;
  for (const key of Object.keys(existing)) {
    if (!activeSet.has(key)) {
      delete existing[key];
      removed++;
    }
  }

  for (const f of scanned) {
    const prev = existing[f.relPath];
    if (!prev) added++;
    else if (prev.mtimeMs !== f.mtimeMs || prev.size !== f.size) updated++;
    else continue;

    existing[f.relPath] = {
      relPath: f.relPath,
      relDir: f.relDir,
      fileName: f.fileName,
      lineCount: f.lineCount,
      size: f.size,
      mtimeMs: f.mtimeMs,
      exports: f.exports,
      imports: f.imports,
    };
  }

  const entries = Object.values(existing).sort((a, b) => a.relPath.localeCompare(b.relPath));
  if (added === 0 && updated === 0 && removed === 0 && fs.existsSync(manifestPath) && fs.existsSync(indexMdPath)) {
    cachedIndex = { root, at: Date.now(), entries };
    return { totalFiles: entries.length, added: 0, updated: 0, removed: 0, entries };
  }

  await fs.promises.writeFile(manifestPath, JSON.stringify(existing, null, 2), 'utf8');
  await fs.promises.writeFile(indexMdPath, formatProjectIndexMarkdown(entries), 'utf8');
  cachedIndex = { root, at: Date.now(), entries };
  logInfo('ProjectIndex', `Indexed ${entries.length} files (+${added} ~${updated} -${removed})`);
  return { totalFiles: entries.length, added, updated, removed, entries };
}

export async function ensureProjectIndexReady(signal?: AbortSignal): Promise<ProjectIndexEntry[]> {
  const existing = readProjectIndexEntriesSync();
  if (existing.length > 0) return existing;
  if (!getActiveWorkspaceRootPath()) return [];
  const res = await runProjectIndex(signal);
  return res.entries;
}

export async function refreshProjectIndexFast(): Promise<void> {
  if (!getActiveWorkspaceRootPath()) return;
  try { await runProjectIndex(); } catch { /* non-fatal */ }
}

export function queryProjectIndex(queryText: string, limit = 25): Array<{ entry: ProjectIndexEntry; score: number }> {
  const entries = readProjectIndexEntriesSync();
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
