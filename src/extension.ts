import * as vscode from 'vscode';
import { SidebarProvider } from './ui/sidebar/SidebarProvider';
import { DiffContentProvider } from './tools/diffProvider';
import { StudioCodeActionProvider } from './engine/modes/inline/codeActions';
import { StudioInlineCompletionProvider } from './engine/modes/inline/inlineCompletion';
import { getOutputChannel, logInfo, showLogs } from './core/logging/logger';
import { ensureRulesetFile } from './core/config/ruleset';
import { ensurePersonasDir } from './personas/personas';
import { ensurePipelinesDir } from './pipelines/pipelines';
import { ensureThemeConfig } from './core/config/themeConfig';
import { openTroubleshootingGuide } from './infra/platform/troubleshootingGuide';
import { pickModelForSetting } from './ui/sidebar/settingsSync';
import { defaultMcpManager } from './infra/mcp/mcpManager';

export function activate(context: vscode.ExtensionContext) {
  const outputChannel = getOutputChannel();
  logInfo('Extension', 'Studio Companion activating');
  const diffProvider = new DiffContentProvider();
  const provider = new SidebarProvider(context.extensionUri, diffProvider);
  const inlineProvider = new StudioInlineCompletionProvider(provider.client, () => provider.getSelectedModelId());

  context.subscriptions.push(
    outputChannel, provider, inlineProvider, defaultMcpManager,
    vscode.workspace.registerTextDocumentContentProvider(DiffContentProvider.scheme, diffProvider),
    vscode.window.registerWebviewViewProvider(SidebarProvider.viewType, provider, { webviewOptions: { retainContextWhenHidden: true } }),
    vscode.languages.registerCodeActionsProvider({ scheme: 'file' }, new StudioCodeActionProvider(), { providedCodeActionKinds: StudioCodeActionProvider.providedCodeActionKinds }),
    vscode.languages.registerInlineCompletionItemProvider([{ scheme: 'file' }, { scheme: 'untitled' }], inlineProvider)
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('studioCompanion.openChat', () => vscode.commands.executeCommand('studioCompanion.chatView.focus')),
    vscode.commands.registerCommand('studioCompanion.attachSelection', () => {
      provider.attachActiveSelection();
      vscode.commands.executeCommand('studioCompanion.chatView.focus');
    }),
    vscode.commands.registerCommand('studioCompanion.refreshModels', () => provider.refreshModels()),
    vscode.commands.registerCommand('studioCompanion.reloadMcp', () => void defaultMcpManager.refreshAll().then((s) => vscode.window.showInformationMessage(`Studio Companion: Loaded ${s.filter((x) => x.connected).length} MCP server(s).`))),
    vscode.commands.registerCommand('studioCompanion.askWithContext', (prompt?: string) => {
      provider.attachActiveSelection();
      vscode.commands.executeCommand('studioCompanion.chatView.focus');
      if (prompt) provider.prefillPrompt(prompt);
    }),
    vscode.commands.registerCommand('studioCompanion.createPersona', async () => {
      const dirUri = await ensurePersonasDir();
      if (!dirUri) { vscode.window.showInformationMessage('Open a workspace folder to create personas in .studio_companion/config/personas/.'); return; }
      const rawName = await vscode.window.showInputBox({ prompt: 'Enter persona handle (e.g. security-auditor, product-manager)', placeHolder: 'security-auditor' });
      if (!rawName) return;
      const slug = rawName.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
      if (!slug) return;
      const fileUri = vscode.Uri.joinPath(dirUri, `${slug}.md`);
      try { await vscode.workspace.fs.stat(fileUri); }
      catch { await vscode.workspace.fs.writeFile(fileUri, Buffer.from(`# ${rawName.trim()}\n\nDescribe this persona's role, priorities, and rules here.\n`, 'utf8')); }
      await vscode.window.showTextDocument(await vscode.workspace.openTextDocument(fileUri), { preview: false });
    }),
    vscode.commands.registerCommand('studioCompanion.createPipeline', async () => {
      const dirUri = await ensurePipelinesDir();
      if (!dirUri) { vscode.window.showInformationMessage('Open a workspace folder to create pipelines in .studio_companion/config/pipelines/.'); return; }
      const rawName = await vscode.window.showInputBox({ prompt: 'Enter pipeline ID (e.g. strict-qa, docs-only)', placeHolder: 'strict-qa' });
      if (!rawName) return;
      const slug = rawName.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
      if (!slug) return;
      const fileUri = vscode.Uri.joinPath(dirUri, `${slug}.json`);
      try { await vscode.workspace.fs.stat(fileUri); }
      catch {
        const starter = {
          id: slug,
          name: rawName.trim(),
          description: 'Custom sandboxed multi-stage pipeline.',
          stages: [
            { id: 'analyze', name: 'Analyze', modelTier: 'primary', prompt: 'Analyze the request:\n\n{{request}}', sandbox: { readOnly: true, allowTerminal: false, maxSteps: 8 }, gate: 'approval' },
            { id: 'execute', name: 'Execute', modelTier: 'primary', prompt: 'Implement the approved plan:\n\n{{request}}\n\nPlan:\n{{prev_output}}', sandbox: { writablePaths: ['src/**', 'tests/**'], maxSteps: 14 }, onFailure: 'retry', maxRetries: 1 },
          ],
        };
        await vscode.workspace.fs.writeFile(fileUri, Buffer.from(JSON.stringify(starter, null, 2) + '\n', 'utf8'));
      }
      await vscode.window.showTextDocument(await vscode.workspace.openTextDocument(fileUri), { preview: false });
    }),
    vscode.commands.registerCommand('studioCompanion.editThemeConfig', async () => {
      const uri = await ensureThemeConfig();
      if (!uri) { vscode.window.showInformationMessage('Open a workspace folder to edit .studio_companion/config/theme_config.json.'); return; }
      await vscode.window.showTextDocument(await vscode.workspace.openTextDocument(uri), { preview: false });
    }),
    vscode.commands.registerCommand('studioCompanion.inlineEdit', () => void provider.runInlineEdit()),
    vscode.commands.registerCommand('studioCompanion.copyDebugReport', () => {
      const ver = String(vscode.extensions.getExtension('studio-companion.studio-companion')?.packageJSON?.version || '0.12.5');
      void provider.copyDebugReport(ver);
    }),
    vscode.commands.registerCommand('studioCompanion.openLogs', () => showLogs()),
    vscode.commands.registerCommand('studioCompanion.troubleshootingGuide', () => void openTroubleshootingGuide()),
    vscode.commands.registerCommand('studioCompanion.selectFastModel', () => void pickModelForSetting(() => provider.client.listModels(), 'fastModel', 'Fast / Small Model')),
    vscode.commands.registerCommand('studioCompanion.selectDefaultModel', () => void pickModelForSetting(() => provider.client.listModels(), 'defaultModel', 'Default Model')),
    vscode.commands.registerCommand('studioCompanion.editRuleset', async () => {
      const uri = await ensureRulesetFile();
      if (!uri) { vscode.window.showInformationMessage('Open a workspace folder to edit .studio_companion/config/ruleset.md.'); return; }
      await vscode.window.showTextDocument(await vscode.workspace.openTextDocument(uri), { preview: false });
    }),
    vscode.commands.registerCommand('studioCompanion.editSystemPrompt', async () => {
      const root = vscode.workspace.workspaceFolders?.[0]?.uri;
      if (!root) { vscode.window.showInformationMessage('Open a workspace folder to edit .studio_companion/config/system_prompt.md.'); return; }
      const dirUri = vscode.Uri.joinPath(root, '.studio_companion', 'config');
      const fileUri = vscode.Uri.joinPath(dirUri, 'system_prompt.md');
      const legacyUri = vscode.Uri.joinPath(root, '.studio_companion', 'system_prompt.md');
      await vscode.workspace.fs.createDirectory(dirUri);
      try { await vscode.workspace.fs.stat(fileUri); }
      catch {
        try {
          const legacyBytes = await vscode.workspace.fs.readFile(legacyUri);
          await vscode.workspace.fs.writeFile(fileUri, legacyBytes);
          await vscode.workspace.fs.delete(legacyUri, { useTrash: false });
        } catch {
          await vscode.workspace.fs.writeFile(fileUri, Buffer.from('# Project System Instructions\n\nAdd coding conventions, architecture rules, or preferred commands for Studio Companion here.\n', 'utf8'));
        }
      }
      await vscode.window.showTextDocument(await vscode.workspace.openTextDocument(fileUri), { preview: false });
    })
  );
  void defaultMcpManager.refreshAll();
}

export function deactivate() {}
