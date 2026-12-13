import * as vscode from 'vscode';
import { DiffContentProvider } from './diffProvider';
import { buildDiffSummary, resolveWorkspaceUri } from './snapshotDiff';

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
    const uri = resolveWorkspaceUri(relPath);
    const bytes = await vscode.workspace.fs.readFile(uri);
    return { path: relPath, existed: true, previousContent: Buffer.from(bytes).toString('utf8') };
  } catch {
    return { path: relPath, existed: false, previousContent: '' };
  }
}

export async function revertSnapshots(snapshots: FileSnapshot[]): Promise<number> {
  let count = 0;
  for (const snap of [...snapshots].reverse()) {
    try {
      const uri = resolveWorkspaceUri(snap.path);
      if (snap.existed) {
        await vscode.workspace.fs.writeFile(uri, Buffer.from(snap.previousContent, 'utf8'));
      } else {
        await vscode.workspace.fs.delete(uri);
      }
      count++;
    } catch {
      // Ignore
    }
  }
  return count;
}

export async function computeFileDiffFromSnapshot(
  snap: FileSnapshot
): Promise<{ added: number; removed: number }> {
  let after = '';
  try {
    const uri = resolveWorkspaceUri(snap.path);
    const bytes = await vscode.workspace.fs.readFile(uri);
    after = Buffer.from(bytes).toString('utf8');
  } catch {
    after = '';
  }
  const summary = buildDiffSummary(snap.path, snap.existed ? snap.previousContent : '', after);
  return { added: summary.added, removed: summary.removed };
}

export async function openSnapshotDiff(
  diffProvider: DiffContentProvider,
  snap: FileSnapshot
): Promise<void> {
  const targetUri = resolveWorkspaceUri(snap.path);
  const leftUri = diffProvider.setContent(
    `snap_${snap.path.replace(/[^a-zA-Z0-9._-]/g, '_')}`,
    snap.existed ? snap.previousContent : ''
  );
  await vscode.commands.executeCommand(
    'vscode.diff',
    leftUri,
    targetUri,
    `Studio Companion: ${snap.path} (Changes)`
  );
}
