import { DiffContentProvider } from '../../tools/diffProvider';
import { FileSnapshot, openSnapshotDiff, revertSnapshots } from '../../tools/tools';
import { ChangedFileRecord, recordSnapshotDeltas } from './changedFileRecords';

export { ChangedFileRecord } from './changedFileRecords';

export class ChangedFilesManager {
  private readonly pending = new Map<string, ChangedFileRecord>();

  clear(): void { this.pending.clear(); }
  getAll(): ChangedFileRecord[] { return Array.from(this.pending.values()); }
  getKeys(): string[] { return Array.from(this.pending.keys()); }
  keep(filePath: string): void { this.pending.delete(filePath); }

  restore(records: ChangedFileRecord[]): void {
    this.pending.clear();
    for (const ch of records) {
      if (ch && ch.filePath) this.pending.set(ch.filePath, { ...ch });
    }
  }

  deleteBySnapshots(snapshots: FileSnapshot[]): void {
    for (const s of snapshots) this.pending.delete(s.path);
  }

  async recordSnapshots(snapshots: FileSnapshot[], source: 'Express' | 'Agent' | 'Probe' | 'Peer Programming'): Promise<void> {
    await recordSnapshotDeltas(this.pending, snapshots, source);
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

  async undo(filePath: string): Promise<boolean> {
    const rec = this.pending.get(filePath);
    if (!rec) return false;
    await revertSnapshots([{ path: rec.filePath, existed: rec.existed, previousContent: rec.previousContent }]);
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
