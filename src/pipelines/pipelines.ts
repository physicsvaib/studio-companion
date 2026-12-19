import * as fs from 'fs';
import * as path from 'path';
import { logWarn } from '../core/logging/logger';
import { getActiveWorkspaceRootPath } from '../infra/storage/workspaceRoot';
import { parsePipelineFile } from './pipelineParser';
import { PipelineDefinition, PipelineInfo, STARTER_PIPELINES } from './pipelineTypes';

const PIPELINES_REL = ['.studio_companion', 'config', 'pipelines'];

export function getPipelinesDirPath(): string | null {
  const root = getActiveWorkspaceRootPath();
  return root ? path.join(root, ...PIPELINES_REL) : null;
}

export function isPipelineFilePath(filePath: string): boolean {
  const dir = getPipelinesDirPath();
  if (!dir) return false;
  const rel = path.relative(dir, filePath);
  return Boolean(rel) && !rel.startsWith('..') && !path.isAbsolute(rel) && rel.toLowerCase().endsWith('.json');
}

export async function ensurePipelinesDir(): Promise<string | null> {
  const dirPath = getPipelinesDirPath();
  if (!dirPath) return null;
  try {
    await fs.promises.mkdir(dirPath, { recursive: true });
    for (const [filename, def] of Object.entries(STARTER_PIPELINES)) {
      const filePath = path.join(dirPath, filename);
      if (!fs.existsSync(filePath)) {
        await fs.promises.writeFile(filePath, JSON.stringify(def, null, 2) + '\n', 'utf8');
      }
    }
    return dirPath;
  } catch (err) {
    logWarn('Pipelines', 'Failed ensuring .studio_companion/config/pipelines directory', err);
    return null;
  }
}

export async function listPipelines(): Promise<PipelineInfo[]> {
  const dirPath = await ensurePipelinesDir();
  if (!dirPath) return [];
  try {
    const entries = await fs.promises.readdir(dirPath, { withFileTypes: true });
    const out: PipelineInfo[] = [];
    for (const entry of entries) {
      if (!entry.isFile() || !entry.name.toLowerCase().endsWith('.json')) continue;
      const id = entry.name.slice(0, -5).trim();
      const fullPath = path.join(dirPath, entry.name);
      const raw = await fs.promises.readFile(fullPath, 'utf8').catch(() => '');
      const def = parsePipelineFile(id, raw);
      if (!def) continue;
      const phases = def.stateMachine?.states ?? def.stages.map((s) => s.state || s.id.toUpperCase());
      out.push({ id: def.id, name: def.name, description: def.description, phases, stageCount: def.stages.length, filePath: fullPath });
    }
    return out.sort((a, b) => a.id.localeCompare(b.id));
  } catch (err) {
    logWarn('Pipelines', 'Failed listing pipelines', err);
    return [];
  }
}

export async function getPipelineById(pipelineId: string): Promise<PipelineDefinition | null> {
  const dirPath = await ensurePipelinesDir();
  if (!dirPath) return null;
  const entries = await fs.promises.readdir(dirPath, { withFileTypes: true }).catch(() => []);
  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.toLowerCase().endsWith('.json')) continue;
    const fileId = entry.name.slice(0, -5).trim();
    const raw = await fs.promises.readFile(path.join(dirPath, entry.name), 'utf8').catch(() => '');
    const def = parsePipelineFile(fileId, raw);
    if (def && (def.id.toLowerCase() === pipelineId.toLowerCase() || fileId.toLowerCase() === pipelineId.toLowerCase())) {
      return def;
    }
  }
  return null;
}
