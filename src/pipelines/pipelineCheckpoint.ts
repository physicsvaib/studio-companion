import * as fs from 'fs';
import * as path from 'path';
import { getPipelinesDirPath } from './pipelines';

export interface PipelineCheckpoint {
  pipelineId: string;
  requestText: string;
  stageIdx: number;
  prevOutput: string;
  done: boolean;
  updatedAt: string;
}

export async function readPipelineCheckpoint(): Promise<PipelineCheckpoint | null> {
  const dir = getPipelinesDirPath();
  if (!dir) return null;
  const filePath = path.join(dir, '.checkpoint.json');
  try {
    if (!fs.existsSync(filePath)) return null;
    return JSON.parse(await fs.promises.readFile(filePath, 'utf8')) as PipelineCheckpoint;
  } catch {
    return null;
  }
}

export async function writePipelineCheckpoint(cp: PipelineCheckpoint): Promise<void> {
  const dir = getPipelinesDirPath();
  if (!dir) return;
  await fs.promises.mkdir(dir, { recursive: true });
  await fs.promises.writeFile(path.join(dir, '.checkpoint.json'), JSON.stringify(cp, null, 2) + '\n', 'utf8');
}
