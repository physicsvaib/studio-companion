import * as vscode from 'vscode';
import {
  AttachedFileInfo,
  estimateTextTokens,
} from '../../engine/context/context';
import { getActiveFileSnapshot, getActiveSelection } from './editorContext';
import { isSensitiveFilePath } from '../../core/permissions/secretGuard';
import { resolveWorkspacePath } from '../../tools/tools';
import { AttachedImageInfo, LMStudioModel } from '../../infra/llm/types';
import {
  loadAttachmentsFromList,
  parseRawToUri,
  pickWorkspaceFilesForAttachment,
  reportAttachFailure,
} from './attachmentIO';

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

  attachSelection(): void {
    const sel = getActiveSelection();
    if (!sel) { this.host.post({ type: 'info', message: 'Select code in an open editor first, then click + Sel.' }); return; }
    if (isSensitiveFilePath(sel.filePath)) { this.host.post({ type: 'info', message: 'Blocked attaching selection from a sensitive file.' }); return; }
    const id = `sel:${sel.filePath}:${sel.startLine}-${sel.endLine}`;
    if (!this.manualFiles.some((f) => f.id === id)) {
      this.manualFiles.push({ id, filePath: `${sel.filePath}:${sel.startLine}-${sel.endLine}`, languageId: sel.languageId, lineCount: sel.endLine - sel.startLine + 1, estimatedTokens: estimateTextTokens(sel.text), content: sel.text });
    }
    this.emitAttachments();
    this.host.onAttachmentsChanged();
  }

  syncActiveFile(): void {
    const snap = getActiveFileSnapshot();
    this.activeFile = snap && !isSensitiveFilePath(snap.filePath) ? snap : null;
    this.emitAttachments();
    this.host.onAttachmentsChanged();
  }

  emitAttachments(): void {
    this.host.post({
      type: 'attachmentsUpdated',
      includeActiveFile: this.includeActiveFile,
      activeFile: this.activeFile ? { filePath: this.activeFile.filePath, estimatedTokens: this.activeFile.estimatedTokens } : null,
      manualFiles: this.manualFiles.map((f) => ({ id: f.id, filePath: f.filePath, estimatedTokens: f.estimatedTokens })),
      attachedImages: this.attachedImages.map((img) => ({ id: img.id, name: img.name, mimeType: img.mimeType, dataUrl: img.dataUrl, estimatedTokens: img.estimatedTokens })),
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
      blocks.push(`Active open file (${this.activeFile.filePath}):\n\`\`\`${this.activeFile.languageId}\n${this.activeFile.content}\n\`\`\``);
    }
    for (const file of this.manualFiles) {
      if (this.includeActiveFile && this.activeFile?.filePath === file.filePath) continue;
      blocks.push(`Attached file (${file.filePath}):\n\`\`\`${file.languageId}\n${file.content}\n\`\`\``);
    }
    if (selection && !isSensitiveFilePath(selection.filePath)) {
      blocks.push(`Selected code (${selection.filePath}:${selection.startLine}-${selection.endLine}):\n\`\`\`${selection.languageId}\n${selection.text}\n\`\`\``);
    }
    return blocks;
  }

  attachImage(name: string, mimeType: string, dataUrl: string): void {
    if (!dataUrl?.startsWith('data:image/')) return;
    this.attachedImages.push({ id: `img:${name}:${dataUrl.length}:${Date.now()}`, name, mimeType, dataUrl, estimatedTokens: 512 });
    this.emitAttachments();
    this.host.onAttachmentsChanged();
    const model = this.host.getSelectedModel();
    const msg = model && model.vision === false
      ? `Attached image ${name}. Note: "${model.id}" may not support vision (VLM).`
      : `Attached image ${name} to context.`;
    this.host.post({ type: 'info', message: msg });
  }

  async attachRelativePaths(paths: string[]): Promise<void> {
    const { attachedCount, failed } = await loadAttachmentsFromList({
      items: paths,
      resolveUri: (rel: string) => vscode.Uri.file(resolveWorkspacePath(rel)),
      hasFile: (id) => this.manualFiles.some((f) => f.id === id),
      onImage: (n, m, d) => this.attachImage(n, m, d),
      onFile: (info) => this.manualFiles.push(info),
      logScope: 'AttachRelativePath',
    });
    if (attachedCount > 0) {
      this.emitAttachments();
      this.host.onAttachmentsChanged();
    } else if (failed.length > 0) {
      reportAttachFailure('AttachRelativePath', `Could not attach ${failed.join(', ')}`, failed, (m) => this.host.post(m));
    }
  }

  async attachUris(rawUris: string[]): Promise<void> {
    const { attachedCount, failed } = await loadAttachmentsFromList({
      items: rawUris,
      resolveUri: parseRawToUri,
      hasFile: (id) => this.manualFiles.some((f) => f.id === id),
      onImage: (n, m, d) => this.attachImage(n, m, d),
      onFile: (info) => this.manualFiles.push(info),
      logScope: 'AttachUri',
    });
    this.emitAttachments();
    this.host.onAttachmentsChanged();
    if (attachedCount > 0) this.host.post({ type: 'info', message: `Attached ${attachedCount} file(s) to context.` });
    else if (failed.length > 0) reportAttachFailure('AttachUri', 'Could not attach dropped file(s)', failed, (m) => this.host.post(m));
  }

  attachDroppedContent(name: string, content: string): void {
    if (!content) return;
    if (isSensitiveFilePath(name)) {
      reportAttachFailure('AttachDropped', `Blocked sensitive file: ${name}`, [`${name} (blocked by secret guard)`], (m) => this.host.post(m));
      return;
    }
    const id = `dropped:${name}:${content.length}`;
    if (this.manualFiles.some((f) => f.id === id)) return;
    const clipped = content.slice(0, 20000);
    this.manualFiles.push({ id, filePath: name, languageId: name.split('.').pop() || 'text', content: clipped, estimatedTokens: estimateTextTokens(clipped) });
    this.emitAttachments();
    this.host.onAttachmentsChanged();
    this.host.post({ type: 'info', message: `Attached ${name} to context.` });
  }

  async pickFiles(): Promise<void> {
    const added = await pickWorkspaceFilesForAttachment((id) => this.manualFiles.some((f) => f.id === id));
    if (added.length === 0) return;
    this.manualFiles.push(...added);
    this.emitAttachments();
    this.host.onAttachmentsChanged();
  }
}
