import * as vscode from 'vscode';
import { SidebarProvider } from './webview/SidebarProvider';
import { DiffContentProvider } from './agent/diffProvider';
import { StudioCodeActionProvider } from './agent/codeActions';
import { getOutputChannel, logInfo, showLogs } from './logger';

export function activate(context: vscode.ExtensionContext) {
  const outputChannel = getOutputChannel();
  logInfo('Extension', 'Studio Companion activating');
  const diffProvider = new DiffContentProvider();
  const provider = new SidebarProvider(context.extensionUri, diffProvider);

  context.subscriptions.push(
    outputChannel,
    provider,
    vscode.workspace.registerTextDocumentContentProvider(
      DiffContentProvider.scheme,
      diffProvider
    ),
    vscode.window.registerWebviewViewProvider(SidebarProvider.viewType, provider, {
      webviewOptions: { retainContextWhenHidden: true },
    }),
    vscode.languages.registerCodeActionsProvider(
      { scheme: 'file' },
      new StudioCodeActionProvider(),
      { providedCodeActionKinds: StudioCodeActionProvider.providedCodeActionKinds }
    )
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('studioCompanion.openChat', () => {
      vscode.commands.executeCommand('studioCompanion.chatView.focus');
    }),
    vscode.commands.registerCommand('studioCompanion.attachSelection', () => {
      provider.attachActiveSelection();
      vscode.commands.executeCommand('studioCompanion.chatView.focus');
    }),
    vscode.commands.registerCommand('studioCompanion.refreshModels', () => {
      provider.refreshModels();
    }),
    vscode.commands.registerCommand('studioCompanion.askWithContext', (prompt?: string) => {
      provider.attachActiveSelection();
      vscode.commands.executeCommand('studioCompanion.chatView.focus');
      if (prompt) {
        provider.prefillPrompt(prompt);
      }
    }),
    vscode.commands.registerCommand('studioCompanion.openLogs', () => {
      showLogs();
    }),
    vscode.commands.registerCommand('studioCompanion.editSystemPrompt', async () => {
      const root = vscode.workspace.workspaceFolders?.[0]?.uri;
      if (!root) {
        vscode.window.showInformationMessage('Open a workspace folder to edit .studio_companion/config/system_prompt.md.');
        return;
      }
      const dirUri = vscode.Uri.joinPath(root, '.studio_companion', 'config');
      const fileUri = vscode.Uri.joinPath(dirUri, 'system_prompt.md');
      const legacyUri = vscode.Uri.joinPath(root, '.studio_companion', 'system_prompt.md');
      await vscode.workspace.fs.createDirectory(dirUri);
      try {
        await vscode.workspace.fs.stat(fileUri);
      } catch {
        try {
          const legacyBytes = await vscode.workspace.fs.readFile(legacyUri);
          await vscode.workspace.fs.writeFile(fileUri, legacyBytes);
          await vscode.workspace.fs.delete(legacyUri, { useTrash: false });
        } catch {
          const starter = '# Project System Instructions\n\nAdd coding conventions, architecture rules, or preferred commands for Studio Companion here.\n';
          await vscode.workspace.fs.writeFile(fileUri, Buffer.from(starter, 'utf8'));
        }
      }
      const doc = await vscode.workspace.openTextDocument(fileUri);
      await vscode.window.showTextDocument(doc, { preview: false });
    })
  );
}

export function deactivate() {}
