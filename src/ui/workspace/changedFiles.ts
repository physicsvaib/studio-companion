import { DiffContentProvider } from '../../tools/diffProvider';
import { appendLastEdited } from '../../infra/storage/scratchpad';
import {
  FileSnapshot,
  computeFileDiffFromSnapshot,
  openSnapshotDiff,
  revertSnapshots,
} from '../../tools/tools';

export interface ChangedFileRecord {
  filePath: string;
  existed: boolean;
  previousContent: string;
  added: number;
  removed: number;
  status: 'pending' | 'kept';
}

export class ChangedFilesManager {
  private readonly pending = new Map<string, ChangedFileRecord>();

  clear(): void {
    this.pending.clear();
  }

  getAll(): ChangedFileRecord[] {
    return Array.from(this.pending.values());
  }

  getKeys(): string[] {
    return Array.from(this.pending.keys());
  }

  restore(records: ChangedFileRecord[]): void {
    this.pending.clear();
    for (const ch of records) {
      if (ch && ch.filePath) {
        this.pending.set(ch.filePath, { ...ch });
      }
    }
  }

  deleteBySnapshots(snapshots: FileSnapshot[]): void {
    for (const s of snapshots) {
      this.pending.delete(s.path);
    }
  }

  async recordSnapshots(snapshots: FileSnapshot[], source: 'Express' | 'Agent'): Promise<void> {
    for (const snap of snapshots) {
      if (!this.pending.has(snap.path)) {
        this.pending.set(snap.path, {
          filePath: snap.path,
          existed: snap.existed,
          previousContent: snap.previousContent,
          added: 0,
          removed: 0,
          status: 'pending',
        });
      }
      const record = this.pending.get(snap.path)!;
      record.status = 'pending';
      const delta = await computeFileDiffFromSnapshot({
        path: record.filePath,
        existed: record.existed,
        previousContent: record.previousContent,
      });
      record.added = delta.added;
      record.removed = delta.removed;
    }

    await appendLastEdited(
      snapshots.map((s) => {
        const rec = this.pending.get(s.path);
        return {
          path: s.path,
          existed: s.existed,
          added: rec?.added ?? 0,
          removed: rec?.removed ?? 0,
          source,
        };
      })
    );
  }

  toWebviewPayload() {
    return Array.from(this.pending.values()).map((f) => ({
      filePath: f.filePath,
      added: f.added,
      removed: f.removed,
      existed: f.existed,
      status: f.status,
    }));
  }

  async openDiff(diffProvider: DiffContentProvider, filePath: string): Promise<boolean> {
    const rec = this.pending.get(filePath);
    if (!rec) return false;
    await openSnapshotDiff(diffProvider, {
      path: rec.filePath,
      existed: rec.existed,
      previousContent: rec.previousContent,
    });
    return true;
  }

  keep(filePath: string): void {
    this.pending.delete(filePath);
  }

  async undo(filePath: string): Promise<boolean> {
    const rec = this.pending.get(filePath);
    if (!rec) return false;
    await revertSnapshots([
      { path: rec.filePath, existed: rec.existed, previousContent: rec.previousContent },
    ]);
    this.pending.delete(filePath);
    return true;
  }

  async undoAll(): Promise<number> {
    const snaps: FileSnapshot[] = Array.from(this.pending.values()).map((r) => ({
      path: r.filePath,
      existed: r.existed,
      previousContent: r.previousContent,
    }));
    const count = await revertSnapshots(snaps);
    this.pending.clear();
    return count;
  }
}
