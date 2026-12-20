import { HarnessCheckpoint, clearHarnessFiles, readHarnessCheckpoint } from '../../engine/modes/harness/harnessPad';
import { PipelineCheckpoint, readPipelineCheckpoint } from '../../pipelines/pipelineRunner';
import { AutoTaskLedger, clearAutoLedger, readAutoLedger } from '../../engine/modes/auto/taskLedger';
import { ProbeLedger, clearProbeLedger, readProbeLedger } from '../../engine/modes/probe/probeLedger';

export interface StateStore<T> {
  read(): Promise<T | null>;
  write(value: T): Promise<void>;
  clear(): Promise<void>;
}

export class MemoryStateStore<T> implements StateStore<T> {
  private value: T | null;
  constructor(initial: T | null = null) { this.value = initial; }
  async read(): Promise<T | null> { return this.value; }
  async write(value: T): Promise<void> { this.value = value; }
  async clear(): Promise<void> { this.value = null; }
}

export type ActiveCheckpoint =
  | { kind: 'harness'; checkpoint: HarnessCheckpoint }
  | { kind: 'pipeline'; checkpoint: PipelineCheckpoint }
  | { kind: 'probe'; checkpoint: ProbeLedger }
  | { kind: 'auto'; checkpoint: AutoTaskLedger };

export class WorkspaceCheckpointStore {
  async getActiveCheckpoint(): Promise<ActiveCheckpoint | null> {
    const hCp = await readHarnessCheckpoint();
    if (hCp && hCp.stage !== 'done') return { kind: 'harness', checkpoint: hCp };
    const pCp = await readPipelineCheckpoint();
    if (pCp && !pCp.done) return { kind: 'pipeline', checkpoint: pCp };
    const prCp = await readProbeLedger();
    if (prCp && prCp.phase !== 'DONE') return { kind: 'probe', checkpoint: prCp };
    const aCp = await readAutoLedger();
    if (aCp && aCp.phase !== 'DONE') return { kind: 'auto', checkpoint: aCp };
    return null;
  }

  async clearCheckpoint(kind: ActiveCheckpoint['kind']): Promise<void> {
    if (kind === 'harness') await clearHarnessFiles();
    else if (kind === 'auto') await clearAutoLedger();
    else if (kind === 'probe') await clearProbeLedger();
  }
}

export const defaultCheckpointStore = new WorkspaceCheckpointStore();
