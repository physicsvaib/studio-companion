import * as vscode from 'vscode';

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

export function getActiveSelection(): ActiveSelection | null {
  const editor = vscode.window.activeTextEditor;
  if (!editor || editor.selection.isEmpty) return null;

  const relPath = vscode.workspace.asRelativePath(editor.document.uri, false);
  return {
    filePath: relPath,
    languageId: editor.document.languageId,
    startLine: editor.selection.start.line + 1,
    endLine: editor.selection.end.line + 1,
    text: editor.document.getText(editor.selection),
  };
}

export function getActiveFileSnapshot(): AttachedFileInfo | null {
  const editor = vscode.window.activeTextEditor;
  if (!editor || editor.document.uri.scheme !== 'file') return null;

  const doc = editor.document;
  const relPath = vscode.workspace.asRelativePath(doc.uri, false);
  let content = doc.getText();
  const lineCount = doc.lineCount;

  if (lineCount > 400) {
    const start = Math.max(0, editor.selection.active.line - 120);
    const end = Math.min(lineCount - 1, editor.selection.active.line + 120);
    const snippet = doc.getText(new vscode.Range(start, 0, end, 10000));
    content = `// Showing lines ${start + 1}-${end + 1} of ${lineCount}\n${snippet}`;
  }

  return {
    id: `active:${doc.uri.toString()}`,
    filePath: relPath,
    languageId: doc.languageId,
    lineCount,
    estimatedTokens: estimateTextTokens(content),
    content,
  };
}

export async function readUriAsAttachment(uri: vscode.Uri): Promise<AttachedFileInfo | null> {
  try {
    const doc = await vscode.workspace.openTextDocument(uri);
    const relPath = vscode.workspace.asRelativePath(uri, false);
    const raw = doc.getText();
    const content = raw.length > 32000 ? raw.slice(0, 32000) + '\n// ...truncated...' : raw;
    return {
      id: uri.toString(),
      filePath: relPath,
      languageId: doc.languageId,
      lineCount: doc.lineCount,
      estimatedTokens: estimateTextTokens(content),
      content,
    };
  } catch {
    return null;
  }
}

export function getWorkspaceSummary(): string {
  const folders = vscode.workspace.workspaceFolders;
  const folderNames = folders ? folders.map((f) => f.name).join(', ') : 'No workspace open';
  const openTabs = vscode.window.tabGroups.all
    .flatMap((g) => g.tabs)
    .map((t) => t.label)
    .slice(0, 12);

  const editor = vscode.window.activeTextEditor;
  const activeLine = editor
    ? `${vscode.workspace.asRelativePath(editor.document.uri, false)} (line ${editor.selection.active.line + 1})`
    : 'none';

  return `Workspace: ${folderNames}. Open tabs: ${openTabs.join(', ') || 'none'}. Active editor: ${activeLine}.`;
}
