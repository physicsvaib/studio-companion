import * as vscode from 'vscode';
import { LMStudioClient } from '../../infra/llm/client';
import { AgentMode, MethodologyMode } from '../../infra/llm/types';
import { DiffContentProvider } from '../../tools/diffProvider';
import { runInlineQuickEdit } from '../../engine/modes/inline/inlineEdit';
import { NativeMicRecorder } from '../../infra/platform/stt';
import { ActivePersona } from '../../personas/personas';
import { AttentionNotifier } from './attentionNotifier';
import { AttachmentManager } from '../workspace/attachments';
import { ModelController } from '../controllers/modelController';
import { SessionController } from '../controllers/sessionController';
import { registerWorkspaceWatchers } from '../workspace/workspaceEvents';
import { ProviderContext } from '../controllers/providerHosts';
import { buildSidebarProviderContext } from './sidebarContext';
import { copySidebarDebugReport, createSidebarDebugReport } from './sidebarDebugReport';
import { runSidebarCompaction, SidebarLifecycleDeps } from './sidebarLifecycle';
import { attachActiveEditorSelection, mountSidebarWebview } from './sidebarWebviewMount';
import { startMicRecording, stopMicRecording, toggleMicRecording } from '../workspace/workspaceActions';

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
  private readonly attachments = new AttachmentManager({ post: (m) => this.post(m), getSelectedModel: () => this.modelsCtrl.getSelectedModel(), onAttachmentsChanged: () => this.emitContextUsage() });

  constructor(private readonly extensionUri: vscode.Uri, private readonly diffProvider: DiffContentProvider) {
    this.modelsCtrl = new ModelController(this.client, (m) => this.post(m));
    this.sessionCtrl = new SessionController(this.diffProvider, (m) => this.post(m));
    this.disposables.push(...registerWorkspaceWatchers({
      client: this.client, getSelectedModelId: () => this.modelsCtrl.selectedModelId,
      onSyncActiveFile: () => this.attachments.syncActiveFile(), onReloadContextConfig: () => this.modelsCtrl.reloadConfig(),
      onEmitContextUsage: () => this.emitContextUsage(), post: (m) => this.post(m),
    }));
  }

  dispose(): void { this.attention.dispose(); this.abortController?.abort(); this.micRecorder.cancel(); this.disposables.forEach((d) => d.dispose()); }

  resolveWebviewView(webviewView: vscode.WebviewView): void {
    this.view = webviewView;
    mountSidebarWebview({ webviewView, extensionUri: this.extensionUri, attention: this.attention, disposables: this.disposables, getProviderContext: () => this.getProviderContext(), getLifecycleDeps: () => this.getLifecycleDeps(), post: (m) => this.post(m) });
  }

  public getSelectedModelId = (): string => this.modelsCtrl.selectedModelId;
  public refreshModels = (): Promise<void> => this.modelsCtrl.refreshModels(() => this.emitContextUsage());
  public prefillPrompt = (text: string): void => this.post({ type: 'prefillPrompt', text });
  public runInlineEdit = (): Promise<void> => runInlineQuickEdit(this.client, this.diffProvider, this.modelsCtrl.selectedModelId);
  public copyDebugReport = (ver: string): Promise<void> => copySidebarDebugReport(this.modelsCtrl, this.currentMode, this.currentMethodology, ver);
  public createDebugReport = (ver: string): Promise<void> => createSidebarDebugReport(this.modelsCtrl, this.currentMode, this.currentMethodology, ver);
  public attachActiveSelection = (): void => attachActiveEditorSelection((m) => this.post(m));
  public toggleMic = (): Promise<void> => toggleMicRecording(this.micRecorder, (m) => this.post(m));
  public startMic = (): Promise<void> => startMicRecording(this.micRecorder, (m) => this.post(m));
  public stopMic = (): Promise<void> => stopMicRecording(this.micRecorder, (m) => this.post(m));
  public newChatSession = (): void => this.resetSession();
  public stopActiveRun = (): void => { this.abortController?.abort(); };

  private getLifecycleDeps(): SidebarLifecycleDeps {
    return {
      client: this.client, modelsCtrl: this.modelsCtrl, sessionCtrl: this.sessionCtrl, attachments: this.attachments,
      getMode: () => this.currentMode, setMode: (m) => { this.currentMode = m; }, getMethodology: () => this.currentMethodology, setMethodology: (m) => { this.currentMethodology = m; },
      refreshModels: () => this.refreshModels(), emitContextUsage: () => this.emitContextUsage(), persistSession: () => this.persistSession(), post: (m) => this.post(m),
    };
  }

  private getProviderContext(): ProviderContext {
    return buildSidebarProviderContext({
      ...this.getLifecycleDeps(), diffProvider: this.diffProvider, micRecorder: this.micRecorder,
      getAwaitingExpressPlanConfirm: () => this.awaitingExpressPlanConfirm, setAwaitingExpressPlanConfirm: (v) => { this.awaitingExpressPlanConfirm = v; },
      getActiveExpressPersona: () => this.activeExpressPersona, setActiveExpressPersona: (p) => { this.activeExpressPersona = p; },
      getStickyPersonaId: () => this.stickyPersonaId, setStickyPersonaId: (id) => { this.stickyPersonaId = id; },
      getAbortController: () => this.abortController, setAbortController: (ac) => { this.abortController = ac; },
      steeringQueue: this.steeringQueue, getSteerInterrupt: () => this.steerInterrupt, setSteerInterrupt: (fn) => { this.steerInterrupt = fn; },
      pendingApprovals: this.pendingApprovals, getPendingEscalation: () => this.pendingEscalation, setPendingEscalation: (fn) => { this.pendingEscalation = fn; },
      getPendingDoubt: () => this.pendingDoubt, setPendingDoubt: (fn) => { this.pendingDoubt = fn; },
      getGuidancePrompted: () => this.guidancePromptedThisSession, markGuidancePrompted: () => { this.guidancePromptedThisSession = true; },
      resetSession: () => this.resetSession(), runCompaction: (f) => runSidebarCompaction(this.getLifecycleDeps(), f), notifyUser: (l, msg, lbl, fn) => this.attention.notify(l, msg, lbl, fn),
    });
  }

  private emitContextUsage = (): void => this.modelsCtrl.emitContextUsage({ mode: this.currentMode, methodology: this.currentMethodology, history: this.sessionCtrl.history, attachmentTokens: this.attachments.getEstimatedTokens(), lastPromptTokens: this.sessionCtrl.lastPromptTokens });
  private persistSession = (): Promise<void> => this.sessionCtrl.persistCurrentSession({ mode: this.currentMode, methodology: this.currentMethodology, selectedModelId: this.modelsCtrl.selectedModelId });
  private resetSession(): void { this.abortController?.abort(); this.awaitingExpressPlanConfirm = false; this.sessionCtrl.resetActiveSessionView({ mode: this.currentMode, methodology: this.currentMethodology, emitUsage: () => this.emitContextUsage() }); }
  private post = (message: unknown): void => { void this.view?.webview.postMessage(message); };
}
