import * as path from 'path';
import { getRuntimeHost } from '../../core/host/runtimeHost';

export interface ActiveSelection {
  filePath: string;
  languageId: string;
  startLine: number;
  endLine: number;
  text: string;
}

export interface AttachedFileInfo {
  id: string;
  filePath: string;
  languageId: string;
  lineCount: number;
  estimatedTokens: number;
  content: string;
}

export function estimateTextTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

export function getWorkspaceSummary(): string {
  const host = getRuntimeHost();
  const root = host.getWorkspaceRoot();
  const folderName = root ? path.basename(root) : 'No workspace open';
  const ed = host.editor?.getActiveEditorContext?.();
  const openTabs = ed?.openFiles?.slice(0, 12) ?? [];
  const activeLine = ed?.relPath ? ed.relPath : 'none';
  return `Workspace: ${folderName}. Open tabs: ${openTabs.join(', ') || 'none'}. Active editor: ${activeLine}.`;
}
