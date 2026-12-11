import * as vscode from 'vscode';
import {
  AttachedFileInfo,
  estimateTextTokens,
  getActiveFileSnapshot,
  readUriAsAttachment,
} from '../agent/context';
import { resolveWorkspaceUri } from '../agent/tools';
import { AttachedImageInfo, LMStudioModel } from '../lmstudio/types';
import { failLoudly, logWarn } from '../logger';

export interface AttachmentUpdateHost {
  post(message: unknown): void;
  getSelectedModel(): LMStudioModel | undefined;
  onAttachmentsChanged(): void;
}

export class AttachmentManager {
  public includeActiveFile = true;
  public activeFile: AttachedFileInfo | null = null;
  public manualFiles: AttachedFileInfo[] = [];
  public attachedImages: AttachedImageInfo[] = [];

  constructor(private readonly host: AttachmentUpdateHost) {}

  clearManualAndImages(): void {
    this.manualFiles = [];
    this.attachedImages = [];
  }

  removeFile(id: string): void {
    this.manualFiles = this.manualFiles.filter((f) => f.id !== id);
    this.emitAttachments();
    this.host.onAttachmentsChanged();
  }

  removeImage(id: string): void {
    this.attachedImages = this.attachedImages.filter((img) => img.id !== id);
    this.emitAttachments();
    this.host.onAttachmentsChanged();
  }

  toggleActiveFile(enabled: boolean): void {
    this.includeActiveFile = enabled;
    this.emitAttachments();
    this.host.onAttachmentsChanged();
  }

  syncActiveFile(): void {
    this.activeFile = getActiveFileSnapshot();
    this.emitAttachments();
    this.host.onAttachmentsChanged();
  }

  emitAttachments(): void {
    this.host.post({
      type: 'attachmentsUpdated',
      includeActiveFile: this.includeActiveFile,
      activeFile: this.activeFile
        ? { filePath: this.activeFile.filePath, estimatedTokens: this.activeFile.estimatedTokens }
        : null,
      manualFiles: this.manualFiles.map((f) => ({
        id: f.id,
        filePath: f.filePath,
        estimatedTokens: f.estimatedTokens,
      })),
      attachedImages: this.attachedImages.map((img) => ({
        id: img.id,
        name: img.name,
        mimeType: img.mimeType,
        dataUrl: img.dataUrl,
        estimatedTokens: img.estimatedTokens,
      })),
    });
  }

  getEstimatedTokens(): number {
    return (
      (this.includeActiveFile && this.activeFile ? this.activeFile.estimatedTokens : 0) +
      this.manualFiles
        .filter((f) => !(this.includeActiveFile && this.activeFile?.filePath === f.filePath))
        .reduce((sum, f) => sum + f.estimatedTokens, 0) +
      this.attachedImages.reduce((sum, img) => sum + img.estimatedTokens, 0)
    );
  }

  buildContextBlocks(
    selection?: { filePath: string; languageId: string; startLine: number; endLine: number; text: string }
  ): string[] {
    const blocks: string[] = [];
    if (this.includeActiveFile && this.activeFile) {
      blocks.push(
        `Active open file (${this.activeFile.filePath}):\n\`\`\`${this.activeFile.languageId}\n${this.activeFile.content}\n\`\`\``
      );
    }
    for (const file of this.manualFiles) {
      if (this.includeActiveFile && this.activeFile?.filePath === file.filePath) continue;
      blocks.push(
        `Attached file (${file.filePath}):\n\`\`\`${file.languageId}\n${file.content}\n\`\`\``
      );
    }
    if (selection) {
      blocks.push(
        `Selected code (${selection.filePath}:${selection.startLine}-${selection.endLine}):\n\`\`\`${selection.languageId}\n${selection.text}\n\`\`\``
      );
    }
    return blocks;
  }

  attachImage(name: string, mimeType: string, dataUrl: string): void {
    if (!dataUrl || !dataUrl.startsWith('data:image/')) return;
    const id = `img:${name}:${dataUrl.length}:${Date.now()}`;
    this.attachedImages.push({
      id,
      name,
      mimeType,
      dataUrl,
      estimatedTokens: 512,
    });
    this.emitAttachments();
    this.host.onAttachmentsChanged();
    const model = this.host.getSelectedModel();
    if (model && model.vision === false) {
      this.host.post({
        type: 'info',
        message: `Attached image ${name}. Note: "${model.id}" may not support vision (VLM).`,
      });
    } else {
      this.host.post({ type: 'info', message: `Attached image ${name} to context.` });
    }
  }

  async tryAttachUriAsImage(uri: vscode.Uri): Promise<boolean> {
    const ext = uri.path.split('.').pop()?.toLowerCase() || '';
    const mimeByExt: Record<string, string> = {
      png: 'image/png',
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      webp: 'image/webp',
      gif: 'image/gif',
      bmp: 'image/bmp',
    };
    const mime = mimeByExt[ext];
    if (!mime) return false;
    const bytes = await vscode.workspace.fs.readFile(uri);
    const dataUrl = `data:${mime};base64,${Buffer.from(bytes).toString('base64')}`;
    const name = uri.path.split('/').pop() || `image.${ext}`;
    this.attachImage(name, mime, dataUrl);
    return true;
  }

  async attachRelativePaths(paths: string[]): Promise<void> {
    let attachedCount = 0;
    const failed: string[] = [];
    for (const rel of paths) {
      try {
        const trimmed = rel.trim();
        if (!trimmed) continue;
        const uri = resolveWorkspaceUri(trimmed);
        if (await this.tryAttachUriAsImage(uri)) {
          attachedCount++;
          continue;
        }
        if (this.manualFiles.some((f) => f.id === uri.toString())) continue;
        const info = await readUriAsAttachment(uri);
        if (info) {
          this.manualFiles.push(info);
          attachedCount++;
        } else {
          failed.push(`${trimmed} (not a readable text file)`);
        }
      } catch (err) {
        logWarn('AttachRelativePath', `Failed attaching ${rel}`, err);
        failed.push(`${rel} (${err instanceof Error ? err.message : String(err)})`);
      }
    }
    if (attachedCount > 0) {
      this.emitAttachments();
      this.host.onAttachmentsChanged();
    } else if (failed.length > 0) {
      failLoudly('AttachRelativePath', `Could not attach ${failed.join(', ')}`, new Error(failed[0]), {
        postToWebview: (m) => this.host.post(m),
      });
    }
  }

  async attachUris(rawUris: string[]): Promise<void> {
    let attachedCount = 0;
    const failed: string[] = [];
    for (const raw of rawUris) {
      try {
        const trimmed = raw.trim();
        if (!trimmed) continue;
        let uri: vscode.Uri;
        if (trimmed.includes('://')) {
          uri = vscode.Uri.parse(trimmed);
        } else if (trimmed.startsWith('/') || /^[a-zA-Z]:[\\/]/.test(trimmed)) {
          uri = vscode.Uri.file(trimmed);
        } else {
          uri = resolveWorkspaceUri(trimmed);
        }
        if (await this.tryAttachUriAsImage(uri)) {
          attachedCount++;
          continue;
        }
        if (this.manualFiles.some((f) => f.id === uri.toString())) continue;
        const info = await readUriAsAttachment(uri);
        if (info) {
          this.manualFiles.push(info);
          attachedCount++;
        } else {
          failed.push(`${trimmed} (unreadable or directory)`);
        }
      } catch (err) {
        logWarn('AttachUri', `Failed attaching dropped URI ${raw}`, err);
        failed.push(`${raw} (${err instanceof Error ? err.message : String(err)})`);
      }
    }
    this.emitAttachments();
    this.host.onAttachmentsChanged();
    if (attachedCount > 0) {
      this.host.post({ type: 'info', message: `Attached ${attachedCount} file(s) to context.` });
    } else if (failed.length > 0) {
      failLoudly('AttachUri', 'Could not attach dropped file(s)', new Error(failed.join('; ')), {
        postToWebview: (m) => this.host.post(m),
      });
    }
  }

  attachDroppedContent(name: string, content: string): void {
    if (!content) return;
    const id = `dropped:${name}:${content.length}`;
    if (this.manualFiles.some((f) => f.id === id)) return;
    const clipped = content.slice(0, 20000);
    this.manualFiles.push({
      id,
      filePath: name,
      languageId: name.split('.').pop() || 'text',
      content: clipped,
      estimatedTokens: estimateTextTokens(clipped),
    });
    this.emitAttachments();
    this.host.onAttachmentsChanged();
    this.host.post({ type: 'info', message: `Attached ${name} to context.` });
  }

  async pickFiles(): Promise<void> {
    const uris = await vscode.workspace.findFiles(
      '**/*',
      '**/{node_modules,.git,dist,__pycache__,.venv}/**',
      300
    );
    if (uris.length === 0) return;

    const items = uris
      .map((u) => ({
        label: vscode.workspace.asRelativePath(u, false),
        uri: u,
      }))
      .sort((a, b) => a.label.localeCompare(b.label));

    const picked = await vscode.window.showQuickPick(items, {
      canPickMany: true,
      placeHolder: 'Select files to attach to Studio Companion context',
    });
    if (!picked || picked.length === 0) return;

    for (const item of picked) {
      if (this.manualFiles.some((f) => f.id === item.uri.toString())) continue;
      const info = await readUriAsAttachment(item.uri);
      if (info) this.manualFiles.push(info);
    }
    this.emitAttachments();
    this.host.onAttachmentsChanged();
  }
}
