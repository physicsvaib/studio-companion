import * as vscode from 'vscode';
import { SidebarProvider } from './ui/sidebar/SidebarProvider';
import { DiffContentProvider } from './tools/diffProvider';
import { StudioCodeActionProvider } from './engine/modes/inline/codeActions';
import { StudioInlineCompletionProvider } from './engine/modes/inline/inlineCompletion';
import { logInfo, showLogs } from './core/logging/logger';
import { setRuntimeHost } from './core/host/runtimeHost';
import { createVscodeRuntimeHost } from './infra/platform/vscodeHost';
import { openTroubleshootingGuide } from './infra/platform/troubleshootingGuide';
import { openDebugManual } from './infra/platform/debugManual';
import { configureTracer } from './core/logging/tracer';
import { resolveBaseUrlForProviderChange, resolveProviderForUrlChange } from './core/config/providerSync';
import { pickModelForSetting } from './ui/sidebar/settingsSync';
import { defaultMcpManager } from './infra/mcp/mcpManager';
import { createStudioCompanionStatusBar, showStudioCompanionQuickMenu } from './ui/sidebar/statusBarMenu';
import { createPersonaCommand, createPipelineCommand, editDesignRulesCommand, editRulesetCommand, editSystemPromptCommand, editThemeConfigCommand } from './ui/workspace/extensionConfigCommands';
import { buildProjectFileIndexCommand, indexProjectCommand, launchPhoenixCommand } from './ui/workspace/extensionProjectCommands';
import { setupSearxngCommand } from './ui/workspace/searxngCommand';
import { registerAquariumShortcutCommands } from './ui/workspace/shortcutActions';
import { ensureStudioCompanionGitignored } from './infra/storage/gitIgnoreGuard';

function syncTracerFromConfig(): void {
  const c = vscode.workspace.getConfiguration('studioCompanion');
  const ws = vscode.workspace.workspaceFolders?.[0]?.name?.replace(/[^a-zA-Z0-9._-]+/g, '-');
  configureTracer({ enabled: c.get<boolean>('enableTracing', true), endpoint: c.get<string>('traceEndpoint') || c.get<string>('jaegerEndpoint') || 'http://localhost:6006/v1/traces', projectName: ws || 'studio-companion' });
}

function getExtensionVersion(): string {
  return String(vscode.extensions.getExtension('studio-companion.studio-companion')?.packageJSON?.version || '0.13.6');
}

export function activate(context: vscode.ExtensionContext) {
  const outputChannel = vscode.window.createOutputChannel('Aquarium');
  const diffProvider = new DiffContentProvider();
  setRuntimeHost(createVscodeRuntimeHost(outputChannel, diffProvider));
  let syncingProviderCfg = false;
  syncTracerFromConfig();
  logInfo('Extension', 'Aquarium activating');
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
    vscode.commands.registerCommand('studioCompanion.attachSelection', () => { provider.attachActiveSelection(); vscode.commands.executeCommand('studioCompanion.chatView.focus'); }),
    vscode.commands.registerCommand('studioCompanion.refreshModels', () => provider.refreshModels()),
    vscode.commands.registerCommand('studioCompanion.buildProjectFileIndex', () => void buildProjectFileIndexCommand()),
    vscode.commands.registerCommand('studioCompanion.indexProject', () => void indexProjectCommand(provider)),
    vscode.commands.registerCommand('studioCompanion.reloadMcp', () => void defaultMcpManager.refreshAll().then((s) => vscode.window.showInformationMessage(`Aquarium: Loaded ${s.filter((x) => x.connected).length} MCP server(s).`))),
    vscode.commands.registerCommand('studioCompanion.askWithContext', (prompt?: string) => { provider.attachActiveSelection(); vscode.commands.executeCommand('studioCompanion.chatView.focus'); if (prompt) provider.prefillPrompt(prompt); }),
    vscode.commands.registerCommand('studioCompanion.createPersona', () => void createPersonaCommand()),
    vscode.commands.registerCommand('studioCompanion.createPipeline', () => void createPipelineCommand()),
    vscode.commands.registerCommand('studioCompanion.editThemeConfig', () => void editThemeConfigCommand()),
    vscode.commands.registerCommand('studioCompanion.inlineEdit', () => void provider.runInlineEdit()),
    vscode.commands.registerCommand('studioCompanion.copyDebugReport', () => void provider.copyDebugReport(getExtensionVersion())),
    vscode.commands.registerCommand('studioCompanion.createDebugReport', () => void provider.createDebugReport(getExtensionVersion())),
    vscode.commands.registerCommand('studioCompanion.openLogs', () => showLogs()),
    vscode.commands.registerCommand('studioCompanion.troubleshootingGuide', () => void openTroubleshootingGuide()),
    vscode.commands.registerCommand('studioCompanion.openDebugManual', () => void openDebugManual()),
    vscode.commands.registerCommand('studioCompanion.launchPhoenix', () => void launchPhoenixCommand()),
    vscode.commands.registerCommand('studioCompanion.setupSearxng', () => void setupSearxngCommand()),
    vscode.workspace.onDidChangeWorkspaceFolders(() => syncTracerFromConfig()),
    vscode.workspace.onDidChangeConfiguration(async (e) => {
      if (e.affectsConfiguration('studioCompanion.enableTracing') || e.affectsConfiguration('studioCompanion.traceEndpoint') || e.affectsConfiguration('studioCompanion.jaegerEndpoint')) syncTracerFromConfig();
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
    vscode.commands.registerCommand('studioCompanion.editDesignRules', () => void editDesignRulesCommand()),
    vscode.commands.registerCommand('studioCompanion.editRuleset', () => void editRulesetCommand()),
    vscode.commands.registerCommand('studioCompanion.editSystemPrompt', () => void editSystemPromptCommand()),
    ...registerAquariumShortcutCommands(provider)
  );
  void ensureStudioCompanionGitignored(vscode.workspace.workspaceFolders?.[0]?.uri.fsPath || '');
  void defaultMcpManager.refreshAll();
}

export function deactivate() {}
