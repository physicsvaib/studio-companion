import { AttachedFileInfo } from '../../engine/context/context';
import { isSensitiveFilePath } from '../../core/permissions/secretGuard';
import { AttachedImageInfo } from '../../infra/llm/types';

export function computeAttachmentTokens(opts: {
  includeActiveFile: boolean;
  activeFile: AttachedFileInfo | null;
  manualFiles: AttachedFileInfo[];
  attachedImages: AttachedImageInfo[];
}): number {
  const activeTokens = opts.includeActiveFile && opts.activeFile ? opts.activeFile.estimatedTokens : 0;
  const manualTokens = opts.manualFiles
    .filter((f) => !(opts.includeActiveFile && opts.activeFile?.filePath === f.filePath))
    .reduce((sum, f) => sum + f.estimatedTokens, 0);
  const imageTokens = opts.attachedImages.reduce((sum, img) => sum + img.estimatedTokens, 0);
  return activeTokens + manualTokens + imageTokens;
}

export function buildAttachmentContextBlocks(opts: {
  includeActiveFile: boolean;
  activeFile: AttachedFileInfo | null;
  manualFiles: AttachedFileInfo[];
  selection?: { filePath: string; languageId: string; startLine: number; endLine: number; text: string };
}): string[] {
  const blocks: string[] = [];
  if (opts.includeActiveFile && opts.activeFile) {
    blocks.push(`Active open file (${opts.activeFile.filePath}):\n\`\`\`${opts.activeFile.languageId}\n${opts.activeFile.content}\n\`\`\``);
  }
  for (const file of opts.manualFiles) {
    if (opts.includeActiveFile && opts.activeFile?.filePath === file.filePath) continue;
    blocks.push(`Attached file (${file.filePath}):\n\`\`\`${file.languageId}\n${file.content}\n\`\`\``);
  }
  if (opts.selection && !isSensitiveFilePath(opts.selection.filePath)) {
    blocks.push(`Selected code (${opts.selection.filePath}:${opts.selection.startLine}-${opts.selection.endLine}):\n\`\`\`${opts.selection.languageId}\n${opts.selection.text}\n\`\`\``);
  }
  return blocks;
}
