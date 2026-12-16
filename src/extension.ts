import * as vscode from 'vscode';
import { SidebarProvider } from './ui/sidebar/SidebarProvider';
import { DiffContentProvider } from './tools/diffProvider';
import { StudioCodeActionProvider } from './engine/modes/inline/codeActions';
import { StudioInlineCompletionProvider } from './engine/modes/inline/inlineCompletion';
import { logInfo, showLogs } from './core/logging/logger';
import { setRuntimeHost } from './core/host/runtimeHost';
import { createVscodeRuntimeHost } from './infra/platform/vscodeHost';
import { ensureRulesFile, ensureRulesetFile } from './core/config/ruleset';
import { ensurePersonasDir } from './personas/personas';
import { ensurePipelinesDir } from './pipelines/pipelines';
import { ensureThemeConfig } from './core/config/themeConfig';
import { commandExists } from './core/config/sttConfig';
import { openTroubleshootingGuide } from './infra/platform/troubleshootingGuide';
import { openDebugManual } from './infra/platform/debugManual';
import { configureTracer } from './core/logging/tracer';
import { resolveBaseUrlForProviderChange, resolveProviderForUrlChange } from './core/config/providerSync';
import { pickModelForSetting } from './ui/sidebar/settingsSync';
import { defaultMcpManager } from './infra/mcp/mcpManager';
import { runProjectRead } from './infra/storage/projectPad';
import { runProjectIndex } from './infra/storage/projectIndex';
import { createStudioCompanionStatusBar, showStudioCompanionQuickMenu } from './ui/sidebar/statusBarMenu';

export function activate(context: vscode.ExtensionContext) {
  const outputChannel = vscode.window.createOutputChannel('Studio Companion');
  const diffProvider = new DiffContentProvider();
  setRuntimeHost(createVscodeRuntimeHost(outputChannel, diffProvider));
  let syncingProviderCfg = false;
  const syncTracer = () => { const c = vscode.workspace.getConfiguration('studioCompanion'); configureTracer({ enabled: c.get<boolean>('enableTracing', true), endpoint: c.get<string>('traceEndpoint') || c.get<string>('jaegerEndpoint') || 'http://localhost:6006/v1/traces' }); };
  syncTracer();
  logInfo('Extension', 'Studio Companion activating');
  const provider = new SidebarProvider(context.extensionUri, diffProvider);
  const inlineProvider = new StudioInlineCompletionProvider(provider.client, () => provider.getSelectedModelId());

  context.subscriptions.push(
    outputChannel, provider, inlineProvider, defaultMcpManager, createStudioCompanionStatusBar(),
    vscode.workspace.registerTextDocumentContentProvider(DiffContentProvider.scheme, diffProvider),
    vscode.window.registerWebviewViewProvider(SidebarProvider.viewType, provider, { webviewOptions: { retainContextWhenHidden: true } }),
    vscode.languages.registerCodeActionsProvider({ scheme: 'file' }, new StudioCodeActionProvider(), { providedCodeActionKinds: StudioCodeActionProvider.providedCodeActionKinds }),
    vscode.languages.registerInlineCompletionItemProvider([{ scheme: 'file' }, { scheme: 'untitled' }], inlineProvider)
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('studioCompanion.openQuickMenu', () => void showStudioCompanionQuickMenu()),
    vscode.commands.registerCommand('studioCompanion.openChat', () => vscode.commands.executeCommand('studioCompanion.chatView.focus')),
    vscode.commands.registerCommand('studioCompanion.attachSelection', () => {
      provider.attachActiveSelection();
      vscode.commands.executeCommand('studioCompanion.chatView.focus');
    }),
    vscode.commands.registerCommand('studioCompanion.refreshModels', () => provider.refreshModels()),
    vscode.commands.registerCommand('studioCompanion.buildProjectFileIndex', async () => { const root = vscode.workspace.workspaceFolders?.[0]?.uri; if (!root) { vscode.window.showInformationMessage('Open a workspace folder to build project_index.'); return; } const res = await runProjectIndex(); vscode.window.showInformationMessage(`Studio Companion: File index updated (${res.totalFiles} files, +${res.added}/~${res.updated}/-${res.removed}).`); try { await vscode.window.showTextDocument(await vscode.workspace.openTextDocument(vscode.Uri.joinPath(root, '.studio_companion', 'scratch_pad', 'project_index', '_index.md')), { preview: false }); } catch { /* ignore */ } }),
    vscode.commands.registerCommand('studioCompanion.indexProject', async () => {
      const root = vscode.workspace.workspaceFolders?.[0]?.uri;
      if (!root) { vscode.window.showInformationMessage('Open a workspace folder to index the project.'); return; }
      await vscode.window.withProgress({ location: vscode.ProgressLocation.Notification, title: 'Studio Companion: Indexing project (/project_read)...' }, async (p) => {
        const res = await runProjectRead(provider.client, provider.getSelectedModelId(), (msg) => p.report({ message: msg }));
        vscode.window.showInformationMessage(`Studio Companion: Indexed ${res.totalFiles} files (${res.updatedFiles} updated).`);
      });
      const indexUri = vscode.Uri.joinPath(root, '.studio_companion', 'project_pad', '_index.md');
      try { await vscode.window.showTextDocument(await vscode.workspace.openTextDocument(indexUri), { preview: false }); } catch { /* ignore */ }
    }),
    vscode.commands.registerCommand('studioCompanion.reloadMcp', () => void defaultMcpManager.refreshAll().then((s) => vscode.window.showInformationMessage(`Studio Companion: Loaded ${s.filter((x) => x.connected).length} MCP server(s).`))),
    vscode.commands.registerCommand('studioCompanion.askWithContext', (prompt?: string) => {
      provider.attachActiveSelection();
      vscode.commands.executeCommand('studioCompanion.chatView.focus');
      if (prompt) provider.prefillPrompt(prompt);
    }),
    vscode.commands.registerCommand('studioCompanion.createPersona', async () => {
      const dirPath = await ensurePersonasDir();
      if (!dirPath) { vscode.window.showInformationMessage('Open a workspace folder to create personas in .studio_companion/config/personas/.'); return; }
      const rawName = await vscode.window.showInputBox({ prompt: 'Enter persona handle (e.g. security-auditor, product-manager)', placeHolder: 'security-auditor' });
      if (!rawName) return;
      const slug = rawName.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
      if (!slug) return;
      const fileUri = vscode.Uri.joinPath(vscode.Uri.file(dirPath), `${slug}.md`);
      try { await vscode.workspace.fs.stat(fileUri); }
      catch { await vscode.workspace.fs.writeFile(fileUri, Buffer.from(`# ${rawName.trim()}\n\nDescribe this persona's role, priorities, and rules here.\n`, 'utf8')); }
      await vscode.window.showTextDocument(await vscode.workspace.openTextDocument(fileUri), { preview: false });
    }),
    vscode.commands.registerCommand('studioCompanion.createPipeline', async () => {
      const dirPath = await ensurePipelinesDir();
      if (!dirPath) { vscode.window.showInformationMessage('Open a workspace folder to create pipelines in .studio_companion/config/pipelines/.'); return; }
      const rawName = await vscode.window.showInputBox({ prompt: 'Enter pipeline ID (e.g. strict-qa, docs-only)', placeHolder: 'strict-qa' });
      if (!rawName) return;
      const slug = rawName.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
      if (!slug) return;
      const fileUri = vscode.Uri.joinPath(vscode.Uri.file(dirPath), `${slug}.json`);
      try { await vscode.workspace.fs.stat(fileUri); }
      catch {
        const starter = {
          id: slug,
          name: rawName.trim(),
          description: 'Custom sandboxed multi-stage pipeline with state machine.',
          stateMachine: { initialState: 'ANALYZE', states: ['ANALYZE', 'EXECUTE', 'DONE'], transitions: { ANALYZE: { onSuccess: 'EXECUTE' }, EXECUTE: { onSuccess: 'DONE', onFailure: 'EXECUTE', maxVisits: 2 } } },
          stages: [
            { id: 'analyze', state: 'ANALYZE', name: 'Analyze', modelTier: 'primary', prompt: 'Analyze the request:\n\n{{request}}', sandbox: { readOnly: true, allowTerminal: false, maxSteps: 8 }, gate: 'approval' },
            { id: 'execute', state: 'EXECUTE', name: 'Execute', modelTier: 'primary', prompt: 'Implement the approved plan:\n\n{{request}}\n\nPlan:\n{{prev_output}}', sandbox: { writablePaths: ['src/**', 'tests/**'], maxSteps: 14 }, onFailure: 'retry', maxRetries: 1 },
          ],
        };
        await vscode.workspace.fs.writeFile(fileUri, Buffer.from(JSON.stringify(starter, null, 2) + '\n', 'utf8'));
      }
      await vscode.window.showTextDocument(await vscode.workspace.openTextDocument(fileUri), { preview: false });
    }),
    vscode.commands.registerCommand('studioCompanion.editThemeConfig', async () => {
      const cfgPath = await ensureThemeConfig();
      if (!cfgPath) { vscode.window.showInformationMessage('Open a workspace folder to edit .studio_companion/config/theme_config.json.'); return; }
      await vscode.window.showTextDocument(await vscode.workspace.openTextDocument(vscode.Uri.file(cfgPath)), { preview: false });
    }),
    vscode.commands.registerCommand('studioCompanion.inlineEdit', () => void provider.runInlineEdit()),
    vscode.commands.registerCommand('studioCompanion.copyDebugReport', () => {
      const ver = String(vscode.extensions.getExtension('studio-companion.studio-companion')?.packageJSON?.version || '0.13.6');
      void provider.copyDebugReport(ver);
    }),
    vscode.commands.registerCommand('studioCompanion.createDebugReport', () => {
      const ver = String(vscode.extensions.getExtension('studio-companion.studio-companion')?.packageJSON?.version || '0.13.6');
      void provider.createDebugReport(ver);
    }),
    vscode.commands.registerCommand('studioCompanion.openLogs', () => showLogs()),
    vscode.commands.registerCommand('studioCompanion.troubleshootingGuide', () => void openTroubleshootingGuide()),
    vscode.commands.registerCommand('studioCompanion.openDebugManual', () => void openDebugManual()),
    vscode.commands.registerCommand('studioCompanion.launchPhoenix', async () => {
      const term = vscode.window.terminals.find((t) => t.name === 'Arize Phoenix') ?? vscode.window.createTerminal('Arize Phoenix');
      term.show(true);
      const cmd = (await commandExists('uvx'))
        ? 'uvx arize-phoenix serve'
        : `${(await commandExists('python3')) ? 'python3' : 'python'} -m phoenix.server.main serve`;
      term.sendText(cmd);
      void vscode.env.openExternal(vscode.Uri.parse('http://localhost:6006'));
    }),
    vscode.workspace.onDidChangeConfiguration(async (e) => {
      if (e.affectsConfiguration('studioCompanion.enableTracing') || (e.affectsConfiguration('studioCompanion.traceEndpoint') || e.affectsConfiguration('studioCompanion.jaegerEndpoint'))) syncTracer();
      if (syncingProviderCfg) return;
      const c = vscode.workspace.getConfiguration('studioCompanion');
      syncingProviderCfg = true;
      try {
        if (e.affectsConfiguration('studioCompanion.provider')) {
          const nextUrl = resolveBaseUrlForProviderChange(c.get<string>('provider') || 'auto', c.get<string>('baseUrl') || '');
          if (nextUrl) await c.update('baseUrl', nextUrl, vscode.ConfigurationTarget.Global);
        } else if (e.affectsConfiguration('studioCompanion.baseUrl')) {
          const nextProv = resolveProviderForUrlChange(c.get<string>('baseUrl') || '', c.get<string>('provider') || 'auto');
          if (nextProv) await c.update('provider', nextProv, vscode.ConfigurationTarget.Global);
        }
      } finally { syncingProviderCfg = false; }
    }),
    vscode.commands.registerCommand('studioCompanion.selectFastModel', () => void pickModelForSetting(() => provider.client.listModels(), 'fastModel', 'Fast / Small Model')),
    vscode.commands.registerCommand('studioCompanion.selectDefaultModel', () => void pickModelForSetting(() => provider.client.listModels(), 'defaultModel', 'Default Model')),
    vscode.commands.registerCommand('studioCompanion.editDesignRules', async () => {
      const rulesPath = await ensureRulesFile();
      if (!rulesPath) { vscode.window.showInformationMessage('Open a workspace folder to edit .studio_companion/config/rules.md.'); return; }
      await vscode.window.showTextDocument(await vscode.workspace.openTextDocument(vscode.Uri.file(rulesPath)), { preview: false });
    }),
    vscode.commands.registerCommand('studioCompanion.editRuleset', async () => {
      const rulesPath = await ensureRulesetFile();
      if (!rulesPath) { vscode.window.showInformationMessage('Open a workspace folder to edit .studio_companion/config/ruleset.md.'); return; }
      await vscode.window.showTextDocument(await vscode.workspace.openTextDocument(vscode.Uri.file(rulesPath)), { preview: false });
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
