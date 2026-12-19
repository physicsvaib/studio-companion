import * as fs from 'fs';
import * as path from 'path';
import { getActiveWorkspaceRootPath } from './workspaceRoot';
import { LMStudioClient } from '../llm/client';
import { logInfo, logWarn } from '../../core/logging/logger';
import { ScannedFileInfo, scanProjectCodeFiles } from './projectPadScanner';
import { extractProjectRunSection } from './projectRunInfo';
import { runRepoWorkerTask } from '../platform/workerBridge';
import { loadManifest, populateManifestSummaries } from './projectPadSummarizer';
import { PAD_REL, readProjectPadIndexSync, setCachedPadIndex, writeDirectoryPads } from './projectPadWriter';

export { readProjectPadIndexSync };

export async function ensureProjectPadReady(client: LMStudioClient, modelId: string, onStatus?: (msg: string) => void, signal?: AbortSignal): Promise<string> {
  const existing = readProjectPadIndexSync();
  if (existing) return existing;
  const res = await runProjectRead(client, modelId, onStatus, signal);
  return res.indexContent;
}

export async function refreshProjectPadFast(): Promise<void> {
  if (!getActiveWorkspaceRootPath()) return;
  try {
    await runProjectRead(null as unknown as LMStudioClient, '', undefined, undefined, true);
  } catch (err) {
    logWarn('ProjectPad', 'Fast pad refresh skipped', err);
  }
}

export async function runProjectRead(
  client: LMStudioClient,
  modelId: string,
  onStatus?: (msg: string) => void,
  signal?: AbortSignal,
  skipLlm = false
): Promise<{ totalFiles: number; updatedFiles: number; padFiles: number; indexContent: string }> {
  const root = getActiveWorkspaceRootPath();
  if (!root) throw new Error('Open a workspace folder to run /project_read.');

  const padDir = path.join(root, ...PAD_REL);
  await fs.promises.mkdir(padDir, { recursive: true });
  const manifestPath = path.join(padDir, '.manifest.json');
  const manifest = await loadManifest(manifestPath);

  onStatus?.('Scanning workspace files for project_pad...');
  const workerScanned = await runRepoWorkerTask<ScannedFileInfo[]>('scanProject', { rootDir: root, maxFiles: 400 });
  const scanned = workerScanned ?? (await scanProjectCodeFiles(root, 400, signal));
  const isFirstInit = Object.keys(manifest).length === 0;
  const activeSet = new Set(scanned.map((f) => f.relPath));
  const dirtyDirs = new Set<string>();
  let removedCount = 0;

  for (const key of Object.keys(manifest)) {
    if (activeSet.has(key)) continue;
    const norm = path.dirname(key).replace(/\\/g, '/');
    dirtyDirs.add(norm === '.' ? '.' : norm);
    delete manifest[key];
    removedCount++;
  }

  const changed = scanned.filter((f) => {
    const prev = manifest[f.relPath];
    return !prev || prev.mtimeMs !== f.mtimeMs || prev.size !== f.size || !prev.summary;
  });
  for (const f of changed) dirtyDirs.add(f.relDir);

  if (!isFirstInit && changed.length === 0 && removedCount === 0 && fs.existsSync(path.join(padDir, '_index.md'))) {
    return { totalFiles: scanned.length, updatedFiles: 0, padFiles: 0, indexContent: readProjectPadIndexSync() };
  }

  await populateManifestSummaries(manifest, changed, client, modelId, skipLlm, onStatus, signal);
  const { indexRows, writtenPads, dirCount } = await writeDirectoryPads(padDir, scanned, manifest, dirtyDirs, isFirstInit);
  const runLines = extractProjectRunSection(root, scanned);
  const indexContent = ['# Project Pad Index (.studio_companion/scratch_pad/project_pad)', '', `Indexed ${scanned.length} file(s) across ${dirCount} directory(s).`, 'Read a directory pad below with `read_file` before opening raw source files.', '', ...runLines, '## Directories', ...indexRows].join('\n');

  const idxPath = path.join(padDir, '_index.md');
  await fs.promises.writeFile(idxPath, indexContent + '\n', 'utf8');
  setCachedPadIndex(idxPath, indexContent.trim());
  await fs.promises.writeFile(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');
  logInfo('ProjectPad', `Indexed ${scanned.length} files (${changed.length} updated) into ${writtenPads.size} pad file(s)`);
  return { totalFiles: scanned.length, updatedFiles: changed.length, padFiles: writtenPads.size, indexContent };
}
