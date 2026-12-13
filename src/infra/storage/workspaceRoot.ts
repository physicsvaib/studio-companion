import * as vscode from 'vscode';

export function getActiveWorkspaceFolder(): vscode.WorkspaceFolder | undefined {
  const activeUri = vscode.window.activeTextEditor?.document.uri;
  if (activeUri) {
    const folder = vscode.workspace.getWorkspaceFolder(activeUri);
    if (folder) return folder;
  }
  return vscode.workspace.workspaceFolders?.[0];
}

export function getActiveWorkspaceRootUri(): vscode.Uri | undefined {
  return getActiveWorkspaceFolder()?.uri;
}

export function getActiveWorkspaceRootPath(): string | undefined {
  return getActiveWorkspaceFolder()?.uri.fsPath;
}
