import * as vscode from 'vscode';
import { SidebarProvider } from './webview/SidebarProvider';
import { DiffContentProvider } from './agent/diffProvider';
import { StudioCodeActionProvider } from './agent/codeActions';
import { getOutputChannel, logInfo, showLogs } from './logger';
import { ensureRulesetFile } from './agent/ruleset';
import { ensurePersonasDir } from './agent/personas';
import { ensureThemeConfig } from './agent/themeConfig';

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
    vscode.commands.registerCommand('studioCompanion.createPersona', async () => {
      const dirUri = await ensurePersonasDir();
      if (!dirUri) {
        vscode.window.showInformationMessage('Open a workspace folder to create personas in .studio_companion/personas/.');
        return;
      }
      const rawName = await vscode.window.showInputBox({
        prompt: 'Enter persona handle (e.g. security-auditor, product-manager)',
        placeHolder: 'security-auditor',
      });
      if (!rawName) return;
      const slug = rawName.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
      if (!slug) return;
      const fileUri = vscode.Uri.joinPath(dirUri, `${slug}.md`);
      try {
        await vscode.workspace.fs.stat(fileUri);
      } catch {
        const starter = `# ${rawName.trim()}\n\nDescribe this persona's role, priorities, and rules here.\n`;
        await vscode.workspace.fs.writeFile(fileUri, Buffer.from(starter, 'utf8'));
      }
      const doc = await vscode.workspace.openTextDocument(fileUri);
      await vscode.window.showTextDocument(doc, { preview: false });
    }),
    vscode.commands.registerCommand('studioCompanion.editThemeConfig', async () => {
      const uri = await ensureThemeConfig();
      if (!uri) {
        vscode.window.showInformationMessage('Open a workspace folder to edit .studio_companion/config/theme_config.json.');
        return;
      }
      const doc = await vscode.workspace.openTextDocument(uri);
      await vscode.window.showTextDocument(doc, { preview: false });
    }),
    vscode.commands.registerCommand('studioCompanion.inlineEdit', () => {
      void provider.runInlineEdit();
    }),
    vscode.commands.registerCommand('studioCompanion.openLogs', () => {
      showLogs();
    }),
    vscode.commands.registerCommand('studioCompanion.editRuleset', async () => {
      const uri = await ensureRulesetFile();
      if (!uri) {
        vscode.window.showInformationMessage('Open a workspace folder to edit .studio_companion/config/ruleset.md.');
        return;
      }
      const doc = await vscode.workspace.openTextDocument(uri);
      await vscode.window.showTextDocument(doc, { preview: false });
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
