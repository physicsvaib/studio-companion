import * as vscode from 'vscode';
import { commandExists } from '../../core/config/sttConfig';
import { logWarn } from '../../core/logging/logger';
import { runProjectIndex } from '../../infra/storage/projectIndex';
import { runProjectRead } from '../../infra/storage/projectPad';
import { SidebarProvider } from '../sidebar/SidebarProvider';

async function openDocIfPresent(uri: vscode.Uri): Promise<void> {
  try {
    await vscode.window.showTextDocument(await vscode.workspace.openTextDocument(uri), { preview: false });
  } catch (err) {
    logWarn('ExtensionCommand', `Could not open ${uri.fsPath}`, err);
  }
}

export async function buildProjectFileIndexCommand(): Promise<void> {
  const root = vscode.workspace.workspaceFolders?.[0]?.uri;
  if (!root) {
    vscode.window.showInformationMessage('Open a workspace folder to build project_index.');
    return;
  }
  const res = await runProjectIndex();
  vscode.window.showInformationMessage(`Studio Companion: File index updated (${res.totalFiles} files, +${res.added}/~${res.updated}/-${res.removed}).`);
  await openDocIfPresent(vscode.Uri.joinPath(root, '.studio_companion', 'scratch_pad', 'project_index', '_index.md'));
}

export async function indexProjectCommand(provider: SidebarProvider): Promise<void> {
  const root = vscode.workspace.workspaceFolders?.[0]?.uri;
  if (!root) {
    vscode.window.showInformationMessage('Open a workspace folder to index the project.');
    return;
  }
  await vscode.window.withProgress({ location: vscode.ProgressLocation.Notification, title: 'Studio Companion: Indexing project (/project_read)...' }, async (p) => {
    const res = await runProjectRead(provider.client, provider.getSelectedModelId(), (msg) => p.report({ message: msg }));
    vscode.window.showInformationMessage(`Studio Companion: Indexed ${res.totalFiles} files (${res.updatedFiles} updated).`);
  });
  await openDocIfPresent(vscode.Uri.joinPath(root, '.studio_companion', 'project_pad', '_index.md'));
}

export async function launchPhoenixCommand(): Promise<void> {
  const term = vscode.window.terminals.find((t) => t.name === 'Arize Phoenix') ?? vscode.window.createTerminal('Arize Phoenix');
  term.show(true);
  const cmd = (await commandExists('uvx'))
    ? 'uvx arize-phoenix serve'
    : `${(await commandExists('python3')) ? 'python3' : 'python'} -m phoenix.server.main serve`;
  term.sendText(cmd);
  void vscode.env.openExternal(vscode.Uri.parse('http://localhost:6006'));
}
