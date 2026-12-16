import { getActiveWorkspaceRootPath } from './workspaceRoot';
import * as fs from 'fs';
import * as path from 'path';
import { LMStudioClient } from '../llm/client';
import { resolveFastModel } from '../../core/config/contextConfig';
import { ChatMessage } from '../llm/types';
import { logInfo, logWarn } from '../../core/logging/logger';
import { ScannedFileInfo, dirToPadSlug, scanProjectCodeFiles, splitDirectoryClusters } from './projectPadScanner';
import { extractProjectRunSection } from './projectRunInfo';
import { runRepoWorkerTask } from '../platform/workerBridge';

interface ManifestEntry {
  mtimeMs: number;
  size: number;
  summary: string;
  padFile: string;
}

const PAD_REL = ['.studio_companion', 'scratch_pad', 'project_pad'];

function getPadDirPath(): string | null {
  const root = getActiveWorkspaceRootPath();
  return root ? path.join(root, ...PAD_REL) : null;
}

let cachedPadIdx: { path: string; at: number; text: string } | null = null;
export function readProjectPadIndexSync(): string {
  const dir = getPadDirPath();
  if (!dir) return '';
  const idxPath = path.join(dir, '_index.md');
  const now = Date.now();
  if (cachedPadIdx && cachedPadIdx.path === idxPath && now - cachedPadIdx.at < 2000) return cachedPadIdx.text;
  try {
    const text = fs.existsSync(idxPath) ? fs.readFileSync(idxPath, 'utf8').trim() : '';
    cachedPadIdx = { path: idxPath, at: now, text };
    return text;
  } catch { return ''; }
}

export async function ensureProjectPadReady(client: LMStudioClient, modelId: string, onStatus?: (msg: string) => void, signal?: AbortSignal): Promise<string> {
  const existing = readProjectPadIndexSync();
  if (existing) return existing;
  const res = await runProjectRead(client, modelId, onStatus, signal);
  return res.indexContent;
}

export async function refreshProjectPadFast(): Promise<void> {
  if (!getActiveWorkspaceRootPath()) return;
  try { await runProjectRead(null as unknown as LMStudioClient, '', undefined, undefined, true); } catch { /* non-fatal */ }
}

export async function runProjectRead(client: LMStudioClient, modelId: string, onStatus?: (msg: string) => void, signal?: AbortSignal, skipLlm = false): Promise<{ totalFiles: number; updatedFiles: number; padFiles: number; indexContent: string }> {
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
    if (!activeSet.has(key)) {
      dirtyDirs.add(path.dirname(key).replace(/\\/g, '/') === '.' ? '.' : path.dirname(key).replace(/\\/g, '/'));
      delete manifest[key];
      removedCount++;
    }
  }

  const changed = scanned.filter((f) => {
    const prev = manifest[f.relPath];
    return !prev || prev.mtimeMs !== f.mtimeMs || prev.size !== f.size || !prev.summary;
  });
  for (const f of changed) dirtyDirs.add(f.relDir);
  if (!isFirstInit && changed.length === 0 && removedCount === 0 && fs.existsSync(path.join(padDir, '_index.md'))) {
    return { totalFiles: scanned.length, updatedFiles: 0, padFiles: 0, indexContent: readProjectPadIndexSync() };
  }

  if (skipLlm) {
    for (const f of changed) manifest[f.relPath] = { mtimeMs: f.mtimeMs, size: f.size, summary: manifest[f.relPath]?.summary || buildFallbackSummary(f), padFile: '' };
  } else for (let i = 0; i < changed.length; i += 5) {
    if (signal?.aborted) break;
    const batch = changed.slice(i, i + 5);
    onStatus?.(`Indexing project_pad (${Math.min(i + batch.length, changed.length)}/${changed.length} changed files)...`);
    const summaries = await summarizeBatch(client, modelId, batch, signal);
    for (const f of batch) manifest[f.relPath] = { mtimeMs: f.mtimeMs, size: f.size, summary: summaries.get(f.relPath) || buildFallbackSummary(f), padFile: '' };
  }

  const byDir = new Map<string, ScannedFileInfo[]>();
  for (const f of scanned) {
    const list = byDir.get(f.relDir) || [];
    list.push(f);
    byDir.set(f.relDir, list);
  }

  const indexRows: string[] = [];
  const writtenPads = new Set<string>();
  for (const [relDir, files] of Array.from(byDir.entries()).sort((a, b) => a[0].localeCompare(b[0]))) {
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

  const runLines = extractProjectRunSection(root, scanned);
  const indexContent = ['# Project Pad Index (.studio_companion/scratch_pad/project_pad)', '', `Indexed ${scanned.length} file(s) across ${byDir.size} directory(s).`, 'Read a directory pad below with `read_file` before opening raw source files.', '', ...runLines, '## Directories', ...indexRows].join('\n');

  await fs.promises.writeFile(path.join(padDir, '_index.md'), indexContent + '\n', 'utf8');
  cachedPadIdx = { path: path.join(padDir, '_index.md'), at: Date.now(), text: indexContent.trim() };
  await fs.promises.writeFile(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');
  logInfo('ProjectPad', `Indexed ${scanned.length} files (${changed.length} updated) into ${writtenPads.size} pad file(s)`);
  return { totalFiles: scanned.length, updatedFiles: changed.length, padFiles: writtenPads.size, indexContent };
}

async function loadManifest(manifestPath: string): Promise<Record<string, ManifestEntry>> {
  try {
    if (fs.existsSync(manifestPath)) return JSON.parse(await fs.promises.readFile(manifestPath, 'utf8'));
  } catch { /* Ignore corrupt manifest */ }
  return {};
}

function buildFallbackSummary(f: ScannedFileInfo): string {
  if (f.exports.length > 0) return `Defines ${f.exports.slice(0, 4).join(', ')}.`;
  return `Module (${f.lineCount} lines).`;
}

async function summarizeBatch(client: LMStudioClient, modelId: string, batch: ScannedFileInfo[], signal?: AbortSignal): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (!modelId || batch.length === 0) return out;
  const payload = batch.map((f) => `FILE: ${f.relPath} (${f.lineCount}L)\nExports: ${f.exports.join(', ') || 'none'}\nImports: ${f.imports.join(', ') || 'none'}\n${f.preview}`).join('\n---\n');

  const messages: ChatMessage[] = [
    { role: 'system', content: 'Summarize each file in ONE concise sentence (<= 18 words) describing its responsibility. Return strict JSON object mapping exact FILE path to summary string.' },
    { role: 'user', content: payload },
  ];
  try {
    const targetModel = await resolveFastModel(modelId);
    const raw = (await client.completeOnce(targetModel, messages, signal)).replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
    const match = raw.match(/\{[\s\S]*\}/);
    if (match) {
      const parsed = JSON.parse(match[0]) as Record<string, unknown>;
      for (const f of batch) {
        if (typeof parsed[f.relPath] === 'string' && parsed[f.relPath]) {
          out.set(f.relPath, String(parsed[f.relPath]).replace(/\s+/g, ' ').trim().slice(0, 140));
        }
      }
    }
  } catch (err) {
    logWarn('ProjectPad', 'Batch summarization failed; using symbol fallback', err);
  }
  return out;
}
