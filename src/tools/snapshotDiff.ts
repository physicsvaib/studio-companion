import * as vscode from 'vscode';
import * as path from 'path';
import { DiffContentProvider } from './diffProvider';

export interface DiffSummary {
  filePath: string;
  added: number;
  removed: number;
  previewLines: Array<{ type: 'add' | 'del' | 'ctx'; text: string }>;
}

export function resolveWorkspaceUri(relPath: string): vscode.Uri {
  const root = vscode.workspace.workspaceFolders?.[0]?.uri;
  if (!root) {
    throw new Error('No workspace folder is open.');
  }
  const normalized = path.normalize(relPath).replace(/^(\.\.[/\\])+/, '');
  return vscode.Uri.joinPath(root, normalized);
}

export function buildDiffSummary(filePath: string, beforeText: string, afterText: string): DiffSummary {
  const oldLines = beforeText ? beforeText.split('\n') : [];
  const newLines = afterText ? afterText.split('\n') : [];

  let prefix = 0;
  while (prefix < oldLines.length && prefix < newLines.length && oldLines[prefix] === newLines[prefix]) {
    prefix++;
  }
  let suffix = 0;
  while (
    suffix < oldLines.length - prefix &&
    suffix < newLines.length - prefix &&
    oldLines[oldLines.length - 1 - suffix] === newLines[newLines.length - 1 - suffix]
  ) {
    suffix++;
  }

  const removedSlice = oldLines.slice(prefix, oldLines.length - suffix);
  const addedSlice = newLines.slice(prefix, newLines.length - suffix);

  const previewLines: Array<{ type: 'add' | 'del' | 'ctx'; text: string }> = [];
  if (prefix > 0) {
    previewLines.push({ type: 'ctx', text: `${prefix}: ${oldLines[prefix - 1]}` });
  }
  for (const line of removedSlice.slice(0, 12)) {
    previewLines.push({ type: 'del', text: line });
  }
  for (const line of addedSlice.slice(0, 16)) {
    previewLines.push({ type: 'add', text: line });
  }
  if (removedSlice.length > 12 || addedSlice.length > 16) {
    previewLines.push({ type: 'ctx', text: '... (open file to view remaining lines)' });
  }

  return {
    filePath,
    added: addedSlice.length,
    removed: removedSlice.length,
    previewLines,
  };
}

export async function openDiffPreview(
  diffProvider: DiffContentProvider,
  callId: string,
  name: string,
  args: Record<string, unknown>
): Promise<DiffSummary | undefined> {
  if (!['edit_file', 'replace_lines', 'create_file'].includes(name)) return undefined;
  try {
    const relPath = String(args.path || '');
    if (!relPath) return undefined;
    const targetUri = resolveWorkspaceUri(relPath);

    let originalText = '';
    let fileExists = true;
    try {
      const bytes = await vscode.workspace.fs.readFile(targetUri);
      originalText = Buffer.from(bytes).toString('utf8');
    } catch {
      fileExists = false;
    }

    let proposedText = originalText;
    if (name === 'create_file') {
      proposedText = String(args.content ?? '');
    } else if (name === 'edit_file') {
      const oldText = String(args.oldText ?? '');
      const newText = String(args.newText ?? '');
      if (originalText.includes(oldText)) {
        proposedText = originalText.replace(oldText, newText);
      }
    } else if (name === 'replace_lines') {
      const lines = originalText.split('\n');
      const start = Math.max(1, Number(args.startLine) || 1);
      const end = Math.min(lines.length, Number(args.endLine) || start);
      const newLines = String(args.newText ?? '').split('\n');
      lines.splice(start - 1, end - start + 1, ...newLines);
      proposedText = lines.join('\n');
    }

    const leftUri = fileExists ? targetUri : diffProvider.setContent(`empty_${callId}`, '');
    const rightUri = diffProvider.setContent(`proposed_${callId}_${path.basename(relPath)}`, proposedText);

    await vscode.commands.executeCommand(
      'vscode.diff',
      leftUri,
      rightUri,
      `Studio Companion: Proposed ${relPath}`
    );

    return buildDiffSummary(relPath, originalText, proposedText);
  } catch {
    return undefined;
  }
}

export * from './fileSnapshots';
