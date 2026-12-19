import * as vscode from 'vscode';
import { AttachedFileInfo } from '../../engine/context/context';
import { isSensitiveFilePath } from '../../core/permissions/secretGuard';
import { readUriAsAttachment } from './editorContext';

export async function pickWorkspaceFilesForAttachment(
  hasFile: (id: string) => boolean
): Promise<AttachedFileInfo[]> {
  const uris = await vscode.workspace.findFiles('**/*', '**/{node_modules,.git,dist,__pycache__,.venv}/**', 300);
  if (uris.length === 0) return [];
  const items = uris
    .map((u) => ({ label: vscode.workspace.asRelativePath(u, false), uri: u }))
    .filter((item) => !isSensitiveFilePath(item.label))
    .sort((a, b) => a.label.localeCompare(b.label));
  const picked = await vscode.window.showQuickPick(items, {
    canPickMany: true,
    placeHolder: 'Select files to attach to Studio Companion context',
  });
  if (!picked?.length) return [];
  const added: AttachedFileInfo[] = [];
  for (const item of picked) {
    if (hasFile(item.uri.toString())) continue;
    const info = await readUriAsAttachment(item.uri);
    if (info) added.push(info);
  }
  return added;
}
