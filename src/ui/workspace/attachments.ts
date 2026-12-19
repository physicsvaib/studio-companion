import * as vscode from 'vscode';
import { AttachedFileInfo, estimateTextTokens } from '../../engine/context/context';
import { getActiveFileSnapshot, getActiveSelection } from './editorContext';
import { isSensitiveFilePath } from '../../core/permissions/secretGuard';
import { resolveWorkspacePath } from '../../tools/tools';
import { AttachedImageInfo, LMStudioModel } from '../../infra/llm/types';
import { loadAttachmentsFromList, parseRawToUri, pickWorkspaceFilesForAttachment, reportAttachFailure } from './attachmentIO';
import { buildAttachmentContextBlocks, computeAttachmentTokens } from './attachmentContext';

export interface AttachmentUpdateHost { post(message: unknown): void; getSelectedModel(): LMStudioModel | undefined; onAttachmentsChanged(): void; }

export class AttachmentManager {
  public includeActiveFile = true;
  public activeFile: AttachedFileInfo | null = null;
  public manualFiles: AttachedFileInfo[] = [];
  public attachedImages: AttachedImageInfo[] = [];
  constructor(private readonly host: AttachmentUpdateHost) {}
  private notifyChanged(): void { this.emitAttachments(); this.host.onAttachmentsChanged(); }
  clearManualAndImages(): void { this.manualFiles = []; this.attachedImages = []; }
  removeFile(id: string): void { this.manualFiles = this.manualFiles.filter((f) => f.id !== id); this.notifyChanged(); }
  removeImage(id: string): void { this.attachedImages = this.attachedImages.filter((img) => img.id !== id); this.notifyChanged(); }
  toggleActiveFile(enabled: boolean): void { this.includeActiveFile = enabled; this.notifyChanged(); }

  attachSelection(): void {
    const sel = getActiveSelection();
    if (!sel) { this.host.post({ type: 'info', message: 'Select code in an open editor first, then click + Sel.' }); return; }
    if (isSensitiveFilePath(sel.filePath)) { this.host.post({ type: 'info', message: 'Blocked attaching selection from a sensitive file.' }); return; }
    const id = `sel:${sel.filePath}:${sel.startLine}-${sel.endLine}`;
    if (!this.manualFiles.some((f) => f.id === id)) {
      this.manualFiles.push({ id, filePath: `${sel.filePath}:${sel.startLine}-${sel.endLine}`, languageId: sel.languageId, lineCount: sel.endLine - sel.startLine + 1, estimatedTokens: estimateTextTokens(sel.text), content: sel.text });
    }
    this.notifyChanged();
  }

  syncActiveFile(): void {
    const snap = getActiveFileSnapshot();
    this.activeFile = snap && !isSensitiveFilePath(snap.filePath) ? snap : null;
    this.notifyChanged();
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
    return computeAttachmentTokens({ includeActiveFile: this.includeActiveFile, activeFile: this.activeFile, manualFiles: this.manualFiles, attachedImages: this.attachedImages });
  }

  buildContextBlocks(selection?: { filePath: string; languageId: string; startLine: number; endLine: number; text: string }): string[] {
    return buildAttachmentContextBlocks({ includeActiveFile: this.includeActiveFile, activeFile: this.activeFile, manualFiles: this.manualFiles, selection });
  }

  attachImage(name: string, mimeType: string, dataUrl: string): void {
    if (!dataUrl?.startsWith('data:image/')) return;
    this.attachedImages.push({ id: `img:${name}:${dataUrl.length}:${Date.now()}`, name, mimeType, dataUrl, estimatedTokens: 512 });
    this.notifyChanged();
    const model = this.host.getSelectedModel();
    this.host.post({ type: 'info', message: model && model.vision === false ? `Attached image ${name}. Note: "${model.id}" may not support vision (VLM).` : `Attached image ${name} to context.` });
  }

  async attachRelativePaths(paths: string[]): Promise<void> {
    const { attachedCount, failed } = await loadAttachmentsFromList({ items: paths, resolveUri: (rel: string) => vscode.Uri.file(resolveWorkspacePath(rel)), hasFile: (id) => this.manualFiles.some((f) => f.id === id), onImage: (n, m, d) => this.attachImage(n, m, d), onFile: (info) => this.manualFiles.push(info), logScope: 'AttachRelativePath' });
    if (attachedCount > 0) this.notifyChanged();
    else if (failed.length > 0) reportAttachFailure('AttachRelativePath', `Could not attach ${failed.join(', ')}`, failed, (m) => this.host.post(m));
  }

  async attachUris(rawUris: string[]): Promise<void> {
    const { attachedCount, failed } = await loadAttachmentsFromList({ items: rawUris, resolveUri: parseRawToUri, hasFile: (id) => this.manualFiles.some((f) => f.id === id), onImage: (n, m, d) => this.attachImage(n, m, d), onFile: (info) => this.manualFiles.push(info), logScope: 'AttachUri' });
    this.notifyChanged();
    if (attachedCount > 0) this.host.post({ type: 'info', message: `Attached ${attachedCount} file(s) to context.` });
    else if (failed.length > 0) reportAttachFailure('AttachUri', 'Could not attach dropped file(s)', failed, (m) => this.host.post(m));
  }

  attachDroppedContent(name: string, content: string): void {
    if (!content) return;
    if (isSensitiveFilePath(name)) { reportAttachFailure('AttachDropped', `Blocked sensitive file: ${name}`, [`${name} (blocked by secret guard)`], (m) => this.host.post(m)); return; }
    const id = `dropped:${name}:${content.length}`;
    if (this.manualFiles.some((f) => f.id === id)) return;
    const clipped = content.slice(0, 20000);
    this.manualFiles.push({ id, filePath: name, languageId: name.split('.').pop() || 'text', content: clipped, estimatedTokens: estimateTextTokens(clipped) });
    this.notifyChanged();
    this.host.post({ type: 'info', message: `Attached ${name} to context.` });
  }

  async pickFiles(): Promise<void> {
    const added = await pickWorkspaceFilesForAttachment((id) => this.manualFiles.some((f) => f.id === id));
    if (added.length === 0) return;
    this.manualFiles.push(...added);
    this.notifyChanged();
  }
}
