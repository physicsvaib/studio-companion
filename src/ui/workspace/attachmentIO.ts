import * as vscode from 'vscode';
import { AttachedFileInfo } from '../../engine/context/context';
import { readUriAsAttachment } from './editorContext';
import { isSensitiveFilePath } from '../../core/permissions/secretGuard';
import { resolveWorkspacePath } from '../../tools/tools';
import { failLoudly, logWarn } from '../../core/logging/logger';

const MIME_BY_EXT: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  bmp: 'image/bmp',
};

export async function tryReadImageUri(
  uri: vscode.Uri
): Promise<{ name: string; mime: string; dataUrl: string } | null> {
  const ext = uri.path.split('.').pop()?.toLowerCase() || '';
  const mime = MIME_BY_EXT[ext];
  if (!mime) return null;
  const bytes = await vscode.workspace.fs.readFile(uri);
  if (bytes.byteLength > 4 * 1024 * 1024) throw new Error('Image exceeds 4 MB limit');
  const dataUrl = `data:${mime};base64,${Buffer.from(bytes).toString('base64')}`;
  const name = uri.path.split('/').pop() || `image.${ext}`;
  return { name, mime, dataUrl };
}

export async function loadAttachmentsFromList(opts: {
  items: string[];
  resolveUri: (raw: string) => vscode.Uri;
  hasFile: (id: string) => boolean;
  onImage: (name: string, mime: string, dataUrl: string) => void;
  onFile: (info: AttachedFileInfo) => void;
  logScope: string;
}): Promise<{ attachedCount: number; failed: string[] }> {
  let attachedCount = 0;
  const failed: string[] = [];
  for (const raw of opts.items) {
    try {
      const trimmed = raw.trim();
      if (!trimmed) continue;
      const uri = opts.resolveUri(trimmed);
      const relOrName = vscode.workspace.asRelativePath(uri, false) || trimmed;
      if (isSensitiveFilePath(relOrName) || isSensitiveFilePath(trimmed)) {
        failed.push(`${trimmed} (blocked by secret guard)`);
        continue;
      }
      const img = await tryReadImageUri(uri);
      if (img) {
        opts.onImage(img.name, img.mime, img.dataUrl);
        attachedCount++;
        continue;
      }
      if (opts.hasFile(uri.toString())) continue;
      const info = await readUriAsAttachment(uri);
      if (info) {
        opts.onFile(info);
        attachedCount++;
      } else {
        failed.push(`${trimmed} (unreadable or directory)`);
      }
    } catch (err) {
      logWarn(opts.logScope, `Failed attaching ${raw}`, err);
      failed.push(`${raw} (${err instanceof Error ? err.message : String(err)})`);
    }
  }
  return { attachedCount, failed };
}

export function parseRawToUri(raw: string): vscode.Uri {
  if (raw.includes('://')) return vscode.Uri.parse(raw);
  if (raw.startsWith('/') || /^[a-zA-Z]:[\\/]/.test(raw)) return vscode.Uri.file(raw);
  return vscode.Uri.file(resolveWorkspacePath(raw));
}

export function reportAttachFailure(scope: string, title: string, failed: string[], post: (m: unknown) => void) {
  if (failed.length === 0) return;
  failLoudly(scope, title, new Error(failed.join('; ')), { postToWebview: post });
}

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
