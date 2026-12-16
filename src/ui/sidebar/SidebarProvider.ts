import * as vscode from 'vscode';
import { LMStudioClient } from '../../infra/llm/client';
import { failLoudly } from '../../core/logging/logger';
import { AgentMode, MethodologyMode } from '../../infra/llm/types';
import { getActiveSelection } from '../workspace/editorContext';
import { compactConversation } from '../../engine/context/compactor';
import { DiffContentProvider } from '../../tools/diffProvider';
import { runInlineQuickEdit } from '../../engine/modes/inline/inlineEdit';
import { buildRedactedDebugReport, createJaegerDebugReportFiles } from '../../infra/platform/debugReport';
import { NativeMicRecorder } from '../../infra/platform/stt';
import { ActivePersona } from '../../personas/personas';
import { AttentionNotifier } from './attentionNotifier';
import { readThemeConfig } from '../../core/config/themeConfig';
import { AttachmentManager } from '../workspace/attachments';
import { getWebviewHtml } from './webviewHtml';
import { generateSessionTitle, loadLatestSession } from '../../infra/storage/sessions';
import { ensureTerminalConfig } from '../../tools/tools';
import { ModelController } from '../controllers/modelController';
import { SessionController } from '../controllers/sessionController';
import { routeWebviewMessage } from './messageRouter';
import { emitPersonaList, emitPipelineList, emitWorkspaceFileList, registerWorkspaceWatchers } from '../workspace/workspaceEvents';
import { ProviderContext, createRouterHost } from '../controllers/providerHosts';
import { runUserMessagePipeline } from '../controllers/userMessagePipeline';
export class SidebarProvider implements vscode.WebviewViewProvider, vscode.Disposable {
  public static readonly viewType = 'studioCompanion.chatView';
  private view?: vscode.WebviewView;
  public readonly client = new LMStudioClient();
  private readonly micRecorder = new NativeMicRecorder();
  private readonly attention = new AttentionNotifier((m) => this.post(m));
  private readonly disposables: vscode.Disposable[] = [];
  private readonly modelsCtrl: ModelController;
  private readonly sessionCtrl: SessionController;
  private currentMode: AgentMode = 'manual';
  private currentMethodology: MethodologyMode = 'standard';
  private awaitingExpressPlanConfirm = false;
  private activeExpressPersona: ActivePersona | null = null;
  private guidancePromptedThisSession = false;
  private stickyPersonaId: string | null = null;
  private steeringQueue: string[] = [];
  private steerInterrupt?: () => void;
  private abortController?: AbortController;
  private pendingApprovals = new Map<string, (approved: boolean) => void>();
  private pendingEscalation?: (d: { action: 'retry' | 'skip' | 'stop'; guidance?: string }) => void;
  private pendingDoubt?: (ans: { skipped: boolean; selected: string[]; otherText: string }) => void;
  private readonly attachments = new AttachmentManager({
    post: (m) => this.post(m),
    getSelectedModel: () => this.modelsCtrl.getSelectedModel(),
    onAttachmentsChanged: () => this.emitContextUsage(),
  });
  constructor(private readonly extensionUri: vscode.Uri, private readonly diffProvider: DiffContentProvider) {
    this.modelsCtrl = new ModelController(this.client, (m) => this.post(m));
    this.sessionCtrl = new SessionController(this.diffProvider, (m) => this.post(m));
    this.disposables.push(...registerWorkspaceWatchers({
      client: this.client, getSelectedModelId: () => this.modelsCtrl.selectedModelId,
      onSyncActiveFile: () => this.attachments.syncActiveFile(),
      onReloadContextConfig: () => this.modelsCtrl.reloadConfig(),
      onEmitContextUsage: () => this.emitContextUsage(), post: (m) => this.post(m),
    }));
  }
  dispose(): void { this.attention.dispose(); this.abortController?.abort(); this.micRecorder.cancel(); this.disposables.forEach((d) => d.dispose()); }
  resolveWebviewView(webviewView: vscode.WebviewView): void {
    this.view = webviewView;
    webviewView.webview.options = { enableScripts: true, localResourceRoots: [vscode.Uri.joinPath(this.extensionUri, 'dist')] };
    webviewView.webview.html = getWebviewHtml(webviewView.webview, this.extensionUri);
    this.disposables.push(this.attention.attachView(webviewView));
    const routerHost = createRouterHost(this.getProviderContext(), () => this.handleReady());
    webviewView.webview.onDidReceiveMessage(async (msg) => {
      this.attention.clear();
      try { await routeWebviewMessage(routerHost, msg as Record<string, unknown>); }
      catch (err) { failLoudly(`WebviewMessage:${String(msg?.type || 'unknown')}`, `Failed handling "${String(msg?.type || 'unknown')}"`, err, { postToWebview: (m) => this.post(m) }); }
    });
  }
  public getSelectedModelId = (): string => this.modelsCtrl.selectedModelId;
  public refreshModels = (): Promise<void> => this.modelsCtrl.refreshModels(() => this.emitContextUsage());
  public prefillPrompt = (text: string): void => this.post({ type: 'prefillPrompt', text });
  public runInlineEdit = (): Promise<void> => runInlineQuickEdit(this.client, this.diffProvider, this.modelsCtrl.selectedModelId);
  public async copyDebugReport(extensionVersion: string): Promise<void> {
    const report = await buildRedactedDebugReport({ extensionVersion, selectedModelId: this.modelsCtrl.selectedModelId, loadedModelsCount: this.modelsCtrl.models.filter((m) => m.state === 'loaded').length, mode: this.currentMode, methodology: this.currentMethodology });
    await vscode.env.clipboard.writeText(report);
    vscode.window.showInformationMessage('Studio Companion: Redacted debug report copied to clipboard.');
  }
  public async createDebugReport(extensionVersion: string): Promise<void> {
    const res = await createJaegerDebugReportFiles({ extensionVersion, selectedModelId: this.modelsCtrl.selectedModelId, loadedModelsCount: this.modelsCtrl.models.filter((m) => m.state === 'loaded').length, mode: this.currentMode, methodology: this.currentMethodology });
    await vscode.env.clipboard.writeText(res.jaegerPath);
    await vscode.window.showTextDocument(await vscode.workspace.openTextDocument(res.reportPath), { preview: false });
    void vscode.window.showInformationMessage(`Studio Companion: Debug report created (${res.spanCount} spans).`, 'Start Phoenix (uvx)', 'Open Phoenix UI').then((pick) => { if (pick === 'Start Phoenix (uvx)') void vscode.commands.executeCommand('studioCompanion.launchPhoenix'); else if (pick === 'Open Phoenix UI') void vscode.env.openExternal(vscode.Uri.parse('http://localhost:6006')); });
  }
  public attachActiveSelection(): void {
    const sel = getActiveSelection();
    if (!sel) { vscode.window.showInformationMessage('Select some code in an editor first.'); return; }
    this.post({ type: 'selectionAttached', selection: sel });
  }
  private getProviderContext(): ProviderContext {
    const self = this;
    return {
      client: this.client, diffProvider: this.diffProvider, micRecorder: this.micRecorder,
      modelsCtrl: this.modelsCtrl, sessionCtrl: this.sessionCtrl, attachments: this.attachments,
      getMode: () => self.currentMode, setMode: (m) => { self.currentMode = m; },
      getMethodology: () => self.currentMethodology, setMethodology: (m) => { self.currentMethodology = m; },
      getAwaitingExpressPlanConfirm: () => self.awaitingExpressPlanConfirm, setAwaitingExpressPlanConfirm: (v) => { self.awaitingExpressPlanConfirm = v; },
      getActiveExpressPersona: () => self.activeExpressPersona, setActiveExpressPersona: (p) => { self.activeExpressPersona = p; },
      getStickyPersonaId: () => self.stickyPersonaId, setStickyPersonaId: (id) => { self.stickyPersonaId = id; },
      getAbortController: () => self.abortController, setAbortController: (ac) => { self.abortController = ac; },
      steeringQueue: this.steeringQueue, setSteerInterrupt: (fn) => { self.steerInterrupt = fn; }, triggerSteerInterrupt: () => self.steerInterrupt?.(), pendingApprovals: this.pendingApprovals,
      getPendingEscalation: () => self.pendingEscalation, setPendingEscalation: (fn) => { self.pendingEscalation = fn; },
      getPendingDoubt: () => self.pendingDoubt, setPendingDoubt: (fn) => { self.pendingDoubt = fn; },
      emitContextUsage: () => this.emitContextUsage(), persistSession: () => this.persistSession(),
      resetSession: () => this.resetSession(), refreshModels: () => this.refreshModels(),
      runCompaction: (f) => this.runCompaction(f),
      handleUserMessage: (m, mode, meth, txt, att) => runUserMessagePipeline({
        ctx: self.getProviderContext(), guidancePromptedThisSession: self.guidancePromptedThisSession,
        onMarkGuidancePrompted: () => { self.guidancePromptedThisSession = true; },
        setPendingEscalation: (fn) => { self.pendingEscalation = fn; },
      }, m, mode, meth, txt, att),
      post: (m) => this.post(m), notifyUser: (l, msg, lbl, fn) => this.notifyUser(l, msg, lbl, fn),
      focusChatView: () => vscode.commands.executeCommand('studioCompanion.chatView.focus'),
    };
  }

  private async handleReady(): Promise<void> {
    ensureTerminalConfig();
    await this.modelsCtrl.reloadConfig();
    if (!this.sessionCtrl.sessionRestored) {
      const cfg = vscode.workspace.getConfiguration('studioCompanion');
      this.currentMode = cfg.get<AgentMode>('defaultMode') || 'manual';
      this.currentMethodology = cfg.get<MethodologyMode>('defaultMethodology') || 'standard';
      this.sessionCtrl.sessionRestored = true;
      const latest = await loadLatestSession();
      if (latest && ((latest.uiMessages?.length ?? 0) > 0 || (latest.history?.length ?? 0) > 0)) {
        this.sessionCtrl.applyLoadedSession(latest, (m, meth, mod) => { this.currentMode = m; this.currentMethodology = meth; if (mod) this.modelsCtrl.selectedModelId = mod; });
      }
    }
    this.post({ type: 'initMode', mode: this.currentMode, methodology: this.currentMethodology });
    this.attachments.syncActiveFile();
    await this.refreshModels();
    if (this.modelsCtrl.models.length === 0) {
      this.post({ type: 'info', message: 'LM Studio not detected or no models loaded. Start LM Studio local server (port 1234) and click Refresh.' });
    }
    if (this.sessionCtrl.uiMessages.length > 0) {
      this.post({ type: 'restoreSession', session: { id: this.sessionCtrl.currentSessionId, title: generateSessionTitle(this.sessionCtrl.uiMessages, this.sessionCtrl.history), mode: this.currentMode, methodology: this.currentMethodology, uiMessages: this.sessionCtrl.uiMessages } });
    }
    this.emitContextUsage();
    this.sessionCtrl.emitChangedFiles(this.currentMode);
    void emitWorkspaceFileList((m) => this.post(m));
    void emitPersonaList((m) => this.post(m));
    void emitPipelineList((m) => this.post(m));
    const themeCfg = await readThemeConfig();
    this.post({ type: 'themeChanged', theme: themeCfg.theme, fontFamily: themeCfg.fontFamily, overrides: themeCfg.overrides });
  }

  private emitContextUsage = (): void => this.modelsCtrl.emitContextUsage({ mode: this.currentMode, methodology: this.currentMethodology, history: this.sessionCtrl.history, attachmentTokens: this.attachments.getEstimatedTokens(), lastPromptTokens: this.sessionCtrl.lastPromptTokens });
  private persistSession = (): Promise<void> => this.sessionCtrl.persistCurrentSession({ mode: this.currentMode, methodology: this.currentMethodology, selectedModelId: this.modelsCtrl.selectedModelId });
  private resetSession(): void {
    this.abortController?.abort();
    this.awaitingExpressPlanConfirm = false;
    this.sessionCtrl.resetActiveSessionView({ mode: this.currentMode, methodology: this.currentMethodology, emitUsage: () => this.emitContextUsage() });
  }

  private async runCompaction(customFocus?: string): Promise<void> {
    if (!this.modelsCtrl.selectedModelId) { this.post({ type: 'error', message: 'Select a model before compacting.' }); return; }
    if (this.sessionCtrl.history.length < 2) { this.post({ type: 'info', message: 'Conversation is already short enough—nothing to compact.' }); return; }
    this.post({ type: 'compacting', active: true });
    try {
      const outcome = await compactConversation(this.client, this.modelsCtrl.selectedModelId, this.sessionCtrl.history, customFocus);
      if (outcome) {
        this.sessionCtrl.history = outcome.newHistory; this.sessionCtrl.lastPromptTokens = null;
        this.sessionCtrl.uiMessages.push({ type: 'compacted', compactResult: outcome.result });
        this.post({ type: 'compacted', result: outcome.result });
        this.emitContextUsage(); await this.persistSession();
      }
    } catch (err) {
      failLoudly('Compaction', 'Conversation compaction failed', err, { postToWebview: (m) => this.post(m) });
    } finally { this.post({ type: 'compacting', active: false }); }
  }

  private notifyUser = (l: 'info' | 'warn', msg: string, lbl?: string, fn?: () => void) => this.attention.notify(l, msg, lbl, fn);

  private post = (message: unknown): void => { void this.view?.webview.postMessage(message); };
}
