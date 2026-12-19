import * as fs from 'fs';
import * as path from 'path';
import { getActiveWorkspaceRootPath } from './workspaceRoot';
import { ScannedFileInfo, scanProjectCodeFiles } from './projectPadScanner';
import { runRepoWorkerTask } from '../platform/workerBridge';
import { logInfo, logWarn } from '../../core/logging/logger';
import {
  INDEX_REL,
  ProjectIndexEntry,
  ProjectIndexStats,
  loadExistingIndexMap,
  readProjectIndexEntriesSync,
  setCachedProjectIndex,
  writeProjectIndexFiles,
} from './projectIndexStore';
import { scoreProjectIndexEntries } from './projectIndexQuery';

export type { ProjectIndexEntry, ProjectIndexStats };
export { readProjectIndexEntriesSync };

export async function runProjectIndex(signal?: AbortSignal): Promise<ProjectIndexStats> {
  const root = getActiveWorkspaceRootPath();
  if (!root) throw new Error('Open a workspace folder to run /project_index.');
  const dir = path.join(root, ...INDEX_REL);
  await fs.promises.mkdir(dir, { recursive: true });
  const manifestPath = path.join(dir, 'files.json');
  const indexMdPath = path.join(dir, '_index.md');

  const existing = await loadExistingIndexMap(manifestPath);
  const workerScanned = await runRepoWorkerTask<ScannedFileInfo[]>('scanProject', { rootDir: root, maxFiles: 600 });
  const scanned = workerScanned ?? (await scanProjectCodeFiles(root, 600, signal));
  const activeSet = new Set(scanned.map((f) => f.relPath));

  let added = 0;
  let updated = 0;
  let removed = 0;
  for (const key of Object.keys(existing)) {
    if (activeSet.has(key)) continue;
    delete existing[key];
    removed++;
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
    setCachedProjectIndex(root, entries);
    return { totalFiles: entries.length, added: 0, updated: 0, removed: 0, entries };
  }

  await writeProjectIndexFiles(manifestPath, indexMdPath, existing, entries);
  setCachedProjectIndex(root, entries);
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
  try {
    await runProjectIndex();
  } catch (err) {
    logWarn('ProjectIndex', 'Fast index refresh skipped', err);
  }
}

export function queryProjectIndex(queryText: string, limit = 25): Array<{ entry: ProjectIndexEntry; score: number }> {
  return scoreProjectIndexEntries(readProjectIndexEntriesSync(), queryText, limit);
}
