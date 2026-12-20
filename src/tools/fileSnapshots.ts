import * as fs from 'fs';
import { getRuntimeHost } from '../core/host/runtimeHost';
import { buildDiffSummary, resolveWorkspacePath } from './snapshotDiff';

export interface FileSnapshot {
  path: string;
  existed: boolean;
  previousContent: string;
}

export async function captureSnapshot(
  name: string,
  args: Record<string, unknown>
): Promise<FileSnapshot | null> {
  if (!['create_file', 'edit_file', 'replace_lines'].includes(name)) return null;
  const relPath = String(args.path || '');
  if (!relPath) return null;
  try {
    const targetPath = resolveWorkspacePath(relPath);
    const previousContent = await fs.promises.readFile(targetPath, 'utf8');
    return { path: relPath, existed: true, previousContent };
  } catch {
    return { path: relPath, existed: false, previousContent: '' };
  }
}

export async function revertSnapshots(snapshots: FileSnapshot[]): Promise<number> {
  let count = 0;
  for (const snap of [...snapshots].reverse()) {
    try {
      const targetPath = resolveWorkspacePath(snap.path);
      if (snap.existed) {
        await fs.promises.writeFile(targetPath, snap.previousContent, 'utf8');
      } else {
        await fs.promises.unlink(targetPath).catch((err: NodeJS.ErrnoException) => {
          if (err?.code !== 'ENOENT') throw err;
        });
      }
      count++;
    } catch (err) {
      console.warn('[fileSnapshots] revert failed:', err);
    }
  }
  return count;
}

export async function computeFileDiffFromSnapshot(
  snap: FileSnapshot
): Promise<{ added: number; removed: number }> {
  let after = '';
  try {
    const targetPath = resolveWorkspacePath(snap.path);
    after = await fs.promises.readFile(targetPath, 'utf8');
  } catch {
    after = '';
  }
  const summary = buildDiffSummary(snap.path, snap.existed ? snap.previousContent : '', after);
  return { added: summary.added, removed: summary.removed };
}

export async function openSnapshotDiff(
  _diffProvider: unknown,
  snap: FileSnapshot
): Promise<void> {
  await getRuntimeHost().editor?.openDiff?.(
    `snap_${snap.path.replace(/[^a-zA-Z0-9._-]/g, '_')}`,
    snap.existed ? snap.previousContent : '',
    snap.path,
    `Aquarium: ${snap.path} (Changes)`
  );
}
