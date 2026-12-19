import * as vscode from 'vscode';
import { AgentMode } from '../../infra/llm/types';
import { getSavedTargetFolder, setSavedTargetFolder } from '../../infra/storage/scratchpad';

async function promptOpenWorkspaceFolder(): Promise<void> {
  const pick = await vscode.window.showInformationMessage(
    'No project folder is open. Which folder would you like to work with?',
    'Choose Folder',
    'Cancel'
  );
  if (pick !== 'Choose Folder') return;
  const chosen = await vscode.window.showOpenDialog({ canSelectFolders: true, canSelectFiles: false, canSelectMany: false, openLabel: 'Open Folder' });
  if (chosen?.[0]) await vscode.commands.executeCommand('vscode.openFolder', chosen[0]);
}

async function listFolderCandidates(folders: readonly vscode.WorkspaceFolder[]): Promise<Array<{ label: string; description?: string; targetPath: string }>> {
  if (folders.length > 1) {
    return folders.map((f) => ({ label: `$(folder) ${f.name}`, description: f.uri.fsPath, targetPath: f.name }));
  }
  const root = folders[0];
  try {
    const entries = await vscode.workspace.fs.readDirectory(root.uri);
    const skip = new Set(['.git', 'node_modules', 'dist', '.studio_companion', 'target', '__pycache__', '.venv']);
    const subdirs = entries.filter(([name, kind]) => kind === vscode.FileType.Directory && !skip.has(name) && !name.startsWith('.')).map(([name]) => name).sort((a, b) => a.localeCompare(b));
    if (subdirs.length < 2) return [];
    const candidates = [{ label: `$(root-folder) Entire workspace (${root.name})`, description: 'Work across the whole repository', targetPath: '.' }];
    for (const dir of subdirs.slice(0, 20)) candidates.push({ label: `$(folder) ${dir}/`, description: `Scope work to ${dir}/`, targetPath: `${dir}/` });
    return candidates;
  } catch {
    return [];
  }
}

export async function resolveTargetFolderIfNeeded(opts: {
  userText: string;
  mode: AgentMode;
  hasManualFiles: boolean;
}): Promise<string | null> {
  const folders = vscode.workspace.workspaceFolders;
  if (!folders || folders.length === 0) {
    await promptOpenWorkspaceFolder();
    return null;
  }
  if (opts.mode === 'readonly') return null;
  const wantsFolderChange =
    /\b(change|switch|different|another|other|new)\s+(folder|directory|dir|repo|workspace|project)\b/i.test(opts.userText) ||
    /\bwork\s+(in|on|with)\s+(?:a\s+)?(different|another|other|new)\s+(folder|directory|dir)\b/i.test(opts.userText);

  const savedFolder = await getSavedTargetFolder();
  if (savedFolder && !wantsFolderChange) return savedFolder;

  if (!wantsFolderChange) {
    if (opts.hasManualFiles) return null;
    const hasExplicit = /@\S+/.test(opts.userText) || /[\/\\]/.test(opts.userText) || /\b[a-zA-Z0-9_-]+\.(ts|js|tsx|jsx|py|rs|go|java|cpp|c|h|md|json|yaml|yml|toml|html|css)\b/i.test(opts.userText);
    if (hasExplicit) return null;
  }

  const candidates = await listFolderCandidates(folders);
  if (candidates.length === 0) return null;
  const picked = await vscode.window.showQuickPick(candidates, {
    placeHolder: wantsFolderChange ? 'Select the new folder you would like to work with' : 'Which folder would you like to work with? (saved in scratch_pad/target_folder.md)',
  });
  if (picked) {
    await setSavedTargetFolder(picked.targetPath);
    return picked.targetPath;
  }
  return savedFolder;
}
