import { appendLastEdited } from '../../infra/storage/scratchpad';
import { FileSnapshot, computeFileDiffFromSnapshot } from '../../tools/tools';

export interface ChangedFileRecord {
  filePath: string;
  existed: boolean;
  previousContent: string;
  added: number;
  removed: number;
  status: 'pending' | 'kept';
}

export async function recordSnapshotDeltas(
  pending: Map<string, ChangedFileRecord>,
  snapshots: FileSnapshot[],
  source: 'Express' | 'Agent' | 'Probe' | 'Peer Programming'
): Promise<void> {
  for (const snap of snapshots) {
    if (!pending.has(snap.path)) {
      pending.set(snap.path, {
        filePath: snap.path,
        existed: snap.existed,
        previousContent: snap.previousContent,
        added: 0,
        removed: 0,
        status: 'pending',
      });
    }
    const record = pending.get(snap.path)!;
    record.status = 'pending';
    const delta = await computeFileDiffFromSnapshot({
      path: record.filePath,
      existed: record.existed,
      previousContent: record.previousContent,
    });
    record.added = delta.added;
    record.removed = delta.removed;
    if (delta.added === 0 && delta.removed === 0) pending.delete(snap.path);
  }

  await appendLastEdited(
    snapshots.map((s) => {
      const rec = pending.get(s.path);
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
