import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';

export function getWorkspaceRootPath(): string | null {
  return vscode.workspace.workspaceFolders?.[0]?.uri.fsPath ?? null;
}

export function getWorkspaceRootUri(): vscode.Uri | null {
  return vscode.workspace.workspaceFolders?.[0]?.uri ?? null;
}

export function getConfigDirPath(root: string): string {
  return path.join(root, '.studio_companion', 'config');
}

export function getScratchDirPath(root: string): string {
  return path.join(root, '.studio_companion', 'scratch_pad');
}

export function getConfigDirUri(root: vscode.Uri): vscode.Uri {
  return vscode.Uri.joinPath(root, '.studio_companion', 'config');
}

export function getScratchDirUri(root: vscode.Uri): vscode.Uri {
  return vscode.Uri.joinPath(root, '.studio_companion', 'scratch_pad');
}

export function getPersonasDirPath(root: string): string {
  return path.join(root, '.studio_companion', 'config', 'personas');
}

export function getLegacyPersonasDirPath(root: string): string {
  return path.join(root, '.studio_companion', 'personas');
}

export function getPipelinesDirPath(root: string): string {
  return path.join(root, '.studio_companion', 'config', 'pipelines');
}

export function getLegacyPipelinesDirPath(root: string): string {
  return path.join(root, '.studio_companion', 'pipelines');
}

export function getSessionsDirPath(root: string): string {
  return path.join(root, '.studio_companion', 'scratch_pad', 'sessions');
}

export function getLegacySessionsDirPath(root: string): string {
  return path.join(root, '.studio_companion', 'sessions');
}

export function getProjectPadDirPath(root: string): string {
  return path.join(root, '.studio_companion', 'scratch_pad', 'project_pad');
}

export function getHarnessDirPath(root: string): string {
  return path.join(root, '.studio_companion', 'scratch_pad', 'harness');
}

export function getExportsDirUri(root: vscode.Uri): vscode.Uri {
  return vscode.Uri.joinPath(root, '.studio_companion', 'scratch_pad', 'exports');
}

export function ensureDirSync(dirPath: string): void {
  if (!fs.existsSync(dirPath)) fs.mkdirSync(dirPath, { recursive: true });
}
