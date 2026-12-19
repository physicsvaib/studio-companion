import * as fs from 'fs';
import { LMStudioClient } from '../llm/client';
import { resolveFastModel } from '../../core/config/contextConfig';
import { ChatMessage } from '../llm/types';
import { logWarn } from '../../core/logging/logger';
import { ScannedFileInfo } from './projectPadScanner';

export interface ManifestEntry {
  mtimeMs: number;
  size: number;
  summary: string;
  padFile: string;
}

export async function loadManifest(manifestPath: string): Promise<Record<string, ManifestEntry>> {
  try {
    if (fs.existsSync(manifestPath)) return JSON.parse(await fs.promises.readFile(manifestPath, 'utf8'));
  } catch (err) {
    logWarn('ProjectPad', 'Corrupt manifest; starting fresh', err);
  }
  return {};
}

export function buildFallbackSummary(f: ScannedFileInfo): string {
  if (f.exports.length > 0) return `Defines ${f.exports.slice(0, 4).join(', ')}.`;
  return `Module (${f.lineCount} lines).`;
}

export async function summarizeBatch(
  client: LMStudioClient,
  modelId: string,
  batch: ScannedFileInfo[],
  signal?: AbortSignal
): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (!modelId || batch.length === 0) return out;
  const payload = batch
    .map((f) => `FILE: ${f.relPath} (${f.lineCount}L)\nExports: ${f.exports.join(', ') || 'none'}\nImports: ${f.imports.join(', ') || 'none'}\n${f.preview}`)
    .join('\n---\n');
  const messages: ChatMessage[] = [
    { role: 'system', content: 'Summarize each file in ONE concise sentence (<= 18 words) describing its responsibility. Return strict JSON object mapping exact FILE path to summary string.' },
    { role: 'user', content: payload },
  ];
  try {
    const targetModel = await resolveFastModel(modelId);
    const raw = (await client.completeOnce(targetModel, messages, signal)).replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) return out;
    const parsed = JSON.parse(match[0]) as Record<string, unknown>;
    for (const f of batch) {
      if (typeof parsed[f.relPath] === 'string' && parsed[f.relPath]) {
        out.set(f.relPath, String(parsed[f.relPath]).replace(/\s+/g, ' ').trim().slice(0, 140));
      }
    }
  } catch (err) {
    logWarn('ProjectPad', 'Batch summarization failed; using symbol fallback', err);
  }
  return out;
}

export async function populateManifestSummaries(
  manifest: Record<string, ManifestEntry>,
  changed: ScannedFileInfo[],
  client: LMStudioClient,
  modelId: string,
  skipLlm: boolean,
  onStatus?: (msg: string) => void,
  signal?: AbortSignal
): Promise<void> {
  if (skipLlm) {
    for (const f of changed) {
      manifest[f.relPath] = { mtimeMs: f.mtimeMs, size: f.size, summary: manifest[f.relPath]?.summary || buildFallbackSummary(f), padFile: '' };
    }
    return;
  }
  for (let i = 0; i < changed.length; i += 5) {
    if (signal?.aborted) break;
    const batch = changed.slice(i, i + 5);
    onStatus?.(`Indexing project_pad (${Math.min(i + batch.length, changed.length)}/${changed.length} changed files)...`);
    const summaries = await summarizeBatch(client, modelId, batch, signal);
    for (const f of batch) {
      manifest[f.relPath] = { mtimeMs: f.mtimeMs, size: f.size, summary: summaries.get(f.relPath) || buildFallbackSummary(f), padFile: '' };
    }
  }
}
