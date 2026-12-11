import * as vscode from 'vscode';
import { LMStudioClient } from '../lmstudio/client';
import { failLoudly, logError, logInfo, logWarn, showLogs } from '../logger';
import { AgentMode, ChatContentPart, ChatMessage, InteractiveDoubt, LMStudioModel, MethodologyMode, ToolCall, getMessageTextContent } from '../lmstudio/types';
import {
  estimateTextTokens,
  getActiveSelection,
} from '../agent/context';
import { compactConversation, estimateHistoryTokens } from '../agent/compactor';
import { DiffContentProvider } from '../agent/diffProvider';
import { refineExpressPlan, runExpressPlanner, runExpressWorkerLoop, summarizeExpressCompletion } from '../agent/express';
import { buildSystemPrompt, runAgentLoop } from '../agent/loop';
import { appendWorkLog, clearLastEdited, clearSessionScratchFiles, getSavedTargetFolder, getScratchFileUri, markLastEditedCompleted, setSavedTargetFolder } from '../agent/scratchpad';
import { NativeMicRecorder } from '../agent/stt';
import { ensureRulesetFile, generateGuidanceFromRuleset, getRulesetUri, hasGuidanceOrRuleset } from '../agent/ruleset';
import { isPersonaFileUri, listPersonas, resolvePersonaFromPrompt } from '../agent/personas';
import { getThemeConfigUri, normalizeThemeName, readThemeConfig, writeThemeSelection } from '../agent/themeConfig';
import { AttachmentManager } from './attachments';
import { ChangedFileRecord, ChangedFilesManager } from './changedFiles';
import { showSessionsQuickPick } from './sessionPicker';
import { getWebviewHtml } from './webviewHtml';
import { getMethodologyLabel, runMethodologyDiscovery, saveDiscoveryToScratchpad } from '../agent/methodology';
import {
  ContextConfig,
  DEFAULT_CONTEXT_CONFIG,
  ensureContextConfig,
  getContextConfigUri,
  readContextConfig,
  resolveEffectiveContextLength,
  syncModelsInContextConfig,
} from '../agent/contextConfig';
import {
  ChatSession,
  UiMessageRecord,
  createSessionId,
  generateSessionTitle,
  loadLatestSession,
  saveSession,
} from '../agent/sessions';
import {
  DiffSummary,
  FileSnapshot,
  ensureTerminalConfig,
  pushGitBranch,
  revertSnapshots,
} from '../agent/tools';

export class SidebarProvider implements vscode.WebviewViewProvider, vscode.Disposable {
  public static readonly viewType = 'studioCompanion.chatView';

  private view?: vscode.WebviewView;
  private readonly client = new LMStudioClient();
  private readonly micRecorder = new NativeMicRecorder();
  private readonly disposables: vscode.Disposable[] = [];

  private models: LMStudioModel[] = [];
  private selectedModelId = '';
  private currentMode: AgentMode = 'manual';
  private currentMethodology: MethodologyMode = 'standard';
  private history: ChatMessage[] = [];
  private uiMessages: UiMessageRecord[] = [];
  private currentSessionId: string | null = null;
  private currentSessionCreatedAt: number = Date.now();
  private sessionRestored = false;
  private contextConfig: ContextConfig = { ...DEFAULT_CONTEXT_CONFIG };
  private lastPromptTokens: number | null = null;
  private awaitingExpressPlanConfirm = false;
  private guidancePromptedThisSession = false;
  private stickyPersonaId: string | null = null;

  private readonly attachments = new AttachmentManager({
    post: (m) => this.post(m),
    getSelectedModel: () => this.models.find((m) => m.id === this.selectedModelId),
    onAttachmentsChanged: () => this.emitContextUsage(),
  });

  private abortController?: AbortController;
  private pendingApprovals = new Map<string, (approved: boolean) => void>();
  private pendingEscalation?: (d: { action: 'retry' | 'skip' | 'stop'; guidance?: string }) => void;
  private pendingDoubt?: (answer: { skipped: boolean; selected: string[]; otherText: string }) => void;
  private snapshotHistory = new Map<string, FileSnapshot[]>();
  private readonly changedFiles = new ChangedFilesManager();

  constructor(
    private readonly extensionUri: vscode.Uri,
    private readonly diffProvider: DiffContentProvider
  ) {
    this.disposables.push(
      vscode.window.onDidChangeActiveTextEditor(() => {
        this.syncActiveFile();
      }),
      vscode.workspace.onDidSaveTextDocument(async (doc) => {
        const cfgUri = getContextConfigUri();
        if (cfgUri && doc.uri.toString() === cfgUri.toString()) {
          this.contextConfig = await readContextConfig();
          ensureTerminalConfig();
          this.emitContextUsage();
        }
        const rulesetUri = getRulesetUri();
        if (rulesetUri && doc.uri.toString() === rulesetUri.toString() && this.selectedModelId) {
          this.post({ type: 'agentStatus', status: 'Distilling ruleset.md into guidance.md...', phase: 'GUIDANCE' });
          await generateGuidanceFromRuleset(this.client, this.selectedModelId);
          this.post({ type: 'agentStatus', status: '', phase: '' });
          vscode.window.showInformationMessage('Studio Companion: Updated .studio_companion/scratch_pad/guidance.md from ruleset.md.');
        }
        if (isPersonaFileUri(doc.uri)) {
          void this.emitPersonas();
          const themeCfg = await readThemeConfig();
          this.post({ type: 'themeChanged', theme: themeCfg.theme, fontFamily: themeCfg.fontFamily, overrides: themeCfg.overrides });
        }
        const themeUri = getThemeConfigUri();
        if (themeUri && doc.uri.toString() === themeUri.toString()) {
          const cfg = await readThemeConfig();
          this.post({ type: 'themeChanged', theme: cfg.theme, fontFamily: cfg.fontFamily, overrides: cfg.overrides });
        }
      })
    );

    const personaWatcher = vscode.workspace.createFileSystemWatcher('**/.studio_companion/personas/*.md');
    personaWatcher.onDidCreate(() => void this.emitPersonas());
    personaWatcher.onDidDelete(() => void this.emitPersonas());
    personaWatcher.onDidChange(() => void this.emitPersonas());
    const configWatcher = vscode.workspace.createFileSystemWatcher('**/.studio_companion/config/*.json');
    configWatcher.onDidChange(async () => {
      const cfg = await readThemeConfig();
      this.post({ type: 'themeChanged', theme: cfg.theme, fontFamily: cfg.fontFamily, overrides: cfg.overrides });
    });
    this.disposables.push(personaWatcher, configWatcher);
  }

  dispose(): void {
    this.abortController?.abort();
    this.micRecorder.cancel();
    for (const d of this.disposables) d.dispose();
  }

  resolveWebviewView(webviewView: vscode.WebviewView): void {
    this.view = webviewView;
    webviewView.webview.options = {
      enableScripts: true,
      localResourceRoots: [vscode.Uri.joinPath(this.extensionUri, 'dist')],
    };

    webviewView.webview.html = getWebviewHtml(webviewView.webview, this.extensionUri);

    webviewView.webview.onDidReceiveMessage(async (msg) => {
      try {
      switch (msg.type) {
        case 'ready': {
          this.contextConfig = await readContextConfig();
          this.currentMode =
            vscode.workspace.getConfiguration('studioCompanion').get<AgentMode>('defaultMode') || 'manual';
          this.currentMethodology =
            vscode.workspace.getConfiguration('studioCompanion').get<MethodologyMode>('defaultMethodology') || 'standard';
          if (!this.sessionRestored) {
            this.sessionRestored = true;
            const latest = await loadLatestSession();
            if (latest && (latest.uiMessages.length > 0 || latest.history.length > 0)) {
              this.applyLoadedSession(latest);
            }
          }
          this.post({ type: 'initMode', mode: this.currentMode, methodology: this.currentMethodology });
          this.syncActiveFile();
          await this.refreshModels();
          if (this.uiMessages.length > 0) {
            this.post({
              type: 'restoreSession',
              session: {
                id: this.currentSessionId,
                title: generateSessionTitle(this.uiMessages, this.history),
                mode: this.currentMode,
                methodology: this.currentMethodology,
                uiMessages: this.uiMessages,
              },
            });
          }
          this.emitContextUsage();
          this.emitChangedFiles();
          void this.emitWorkspaceFiles();
          void this.emitPersonas();
          const themeCfg = await readThemeConfig();
          this.post({ type: 'themeChanged', theme: themeCfg.theme, fontFamily: themeCfg.fontFamily, overrides: themeCfg.overrides });
          break;
        }

        case 'setMode':
          this.currentMode = (msg.mode as AgentMode) || 'manual';
          this.emitContextUsage();
          this.emitChangedFiles();
          if (this.currentSessionId) void this.persistCurrentSession();
          break;

        case 'setMethodology':
          this.currentMethodology = (msg.methodology as MethodologyMode) || 'standard';
          this.emitContextUsage();
          if (this.currentSessionId) void this.persistCurrentSession();
          break;

        case 'setTheme': {
          const cfg = await writeThemeSelection(normalizeThemeName(msg.theme));
          this.post({ type: 'themeChanged', theme: cfg.theme, fontFamily: cfg.fontFamily, overrides: cfg.overrides });
          break;
        }

        case 'doubtResponse':
          if (this.pendingDoubt) {
            const fn = this.pendingDoubt;
            this.pendingDoubt = undefined;
            fn({
              skipped: Boolean(msg.skipped),
              selected: Array.isArray(msg.selected) ? msg.selected.map(String) : [],
              otherText: String(msg.otherText || ''),
            });
          }
          break;

        case 'pushExpressBranch':
          await this.handlePushExpressBranch(String(msg.branchName || ''));
          break;

        case 'selectModel':
          this.selectedModelId = String(msg.modelId || '');
          this.emitContextUsage();
          if (this.currentSessionId) void this.persistCurrentSession();
          break;

        case 'refreshModels':
          await this.refreshModels();
          break;

        case 'loadModel':
          await this.handleLoadModel(msg.modelId);
          break;

        case 'unloadModel':
          await this.handleUnloadModel(msg.instanceId);
          break;

        case 'toggleActiveFile':
          this.attachments.toggleActiveFile(Boolean(msg.enabled));
          break;

        case 'attachUris':
          await this.attachments.attachUris(msg.uris as string[]);
          break;

        case 'attachDroppedContent':
          this.attachments.attachDroppedContent(String(msg.name || 'dropped.txt'), String(msg.content || ''));
          break;

        case 'pickFiles':
          await this.attachments.pickFiles();
          break;

        case 'listWorkspaceFiles':
          await this.emitWorkspaceFiles();
          break;

        case 'listPersonas':
          await this.emitPersonas();
          break;

        case 'attachRelativePaths':
          await this.attachments.attachRelativePaths(Array.isArray(msg.paths) ? msg.paths.map(String) : []);
          break;

        case 'removeFile':
          this.attachments.removeFile(String(msg.id || ''));
          break;

        case 'attachImage':
          this.attachments.attachImage(String(msg.name || 'image.png'), String(msg.mimeType || 'image/png'), String(msg.dataUrl || ''));
          break;

        case 'removeImage':
          this.attachments.removeImage(String(msg.id || ''));
          break;

        case 'insertCode':
          await this.insertCodeAtCursor(String(msg.code || ''));
          break;

        case 'openFile':
          await this.openWorkspaceFile(String(msg.path || ''));
          break;

        case 'openHandoff':
          await this.openHandoffFile();
          break;

        case 'diffChangedFile':
          await this.handleDiffChangedFile(String(msg.filePath || ''));
          break;

        case 'keepChangedFile':
          this.handleKeepChangedFile(String(msg.filePath || ''));
          break;

        case 'undoChangedFile':
          await this.handleUndoChangedFile(String(msg.filePath || ''));
          break;

        case 'keepAllChangedFiles':
          this.changedFiles.clear();
          this.emitChangedFiles();
          void markLastEditedCompleted();
          void this.persistCurrentSession();
          break;

        case 'undoAllChangedFiles':
          await this.handleUndoAllChangedFiles();
          break;

        case 'approveExpressPlan':
          await this.executeApprovedExpressPlan();
          break;

        case 'cancelExpressPlan':
          this.awaitingExpressPlanConfirm = false;
          this.post({ type: 'info', message: 'Express plan cancelled.' });
          break;

        case 'escalationResponse':
          if (this.pendingEscalation) {
            const fn = this.pendingEscalation;
            this.pendingEscalation = undefined;
            fn({
              action: msg.action as 'retry' | 'skip' | 'stop',
              guidance: msg.guidance ? String(msg.guidance) : undefined,
            });
          }
          break;

        case 'compactNow':
          await this.runCompaction(String(msg.focus || ''));
          break;

        case 'openContextConfig':
          await this.handleOpenContextConfig();
          break;

        case 'showSessions':
          await this.handleShowSessions();
          break;

        case 'revertTurn': {
          const snaps = this.snapshotHistory.get(msg.turnId);
          if (snaps) {
            const count = await revertSnapshots(snaps);
            this.snapshotHistory.delete(msg.turnId);
            for (const s of snaps) {
              this.changedFiles.deleteBySnapshots([s]);
            }
            this.emitChangedFiles();
            this.post({ type: 'reverted', turnId: msg.turnId, count });
          }
          break;
        }

        case 'sendMessage':
          await this.handleUserMessage(
            msg.modelId || this.selectedModelId,
            (msg.mode as AgentMode) || this.currentMode,
            (msg.methodology as MethodologyMode) || this.currentMethodology,
            String(msg.text || ''),
            msg.attachment
          );
          break;

        case 'stopGeneration':
          this.abortController?.abort();
          break;

        case 'approvalResponse': {
          const resolver = this.pendingApprovals.get(msg.callId);
          if (resolver) {
            this.pendingApprovals.delete(msg.callId);
            resolver(Boolean(msg.approved));
          }
          break;
        }

        case 'clearChat':
          this.abortController?.abort();
          await this.persistCurrentSession();
          this.currentSessionId = null;
          this.currentSessionCreatedAt = Date.now();
          this.history = [];
          this.uiMessages = [];
          this.lastPromptTokens = null;
          this.awaitingExpressPlanConfirm = false;
          this.snapshotHistory.clear();
          this.changedFiles.clear();
          void clearLastEdited();
          this.emitChangedFiles();
          this.emitContextUsage();
          break;

        case 'openLogs':
          showLogs();
          break;

        case 'toggleMic':
          await this.handleToggleMic();
          break;

        case 'webviewError': {
          const detail = msg.stack ? `${msg.message}\n${msg.stack}` : String(msg.message || 'Unknown webview error');
          logError('WebviewUI', detail);
          void vscode.window
            .showErrorMessage(`Studio Companion UI Error: ${msg.message || 'Unknown error'}`, 'Open Logs')
            .then((picked) => {
              if (picked === 'Open Logs') showLogs();
            });
          break;
        }
      }
      } catch (err) {
        failLoudly(
          `WebviewMessage:${String(msg?.type || 'unknown')}`,
          `Failed handling "${String(msg?.type || 'unknown')}"`,
          err,
          { postToWebview: (m) => this.post(m) }
        );
      }
    });
  }

  public async refreshModels(): Promise<void> {
    try {
      this.models = await this.client.listModels();
      if (!this.selectedModelId && this.models.length > 0) {
        const loaded = this.models.find((m) => m.state === 'loaded');
        this.selectedModelId = (loaded || this.models[0]).id;
      }
      this.contextConfig = await syncModelsInContextConfig(this.models);
      this.post({ type: 'models', models: this.models, selectedModelId: this.selectedModelId });
      this.emitContextUsage();
    } catch (err) {
      failLoudly('RefreshModels', 'Could not refresh LM Studio models', err, {
        postToWebview: (m) => this.post(m),
      });
    }
  }

  public attachActiveSelection(): void {
    const sel = getActiveSelection();
    if (!sel) {
      vscode.window.showInformationMessage('Select some code in an editor first.');
      return;
    }
    this.post({ type: 'selectionAttached', selection: sel });
  }

  public prefillPrompt(text: string): void {
    this.post({ type: 'prefillPrompt', text });
  }

  private async notifyUser(
    level: 'info' | 'warn',
    message: string,
    actionLabel?: string,
    onAction?: () => void
  ): Promise<void> {
    const fn =
      level === 'warn'
        ? vscode.window.showWarningMessage
        : vscode.window.showInformationMessage;
    const picked = actionLabel ? await fn(message, actionLabel) : await fn(message);
    if (picked && picked === actionLabel && onAction) {
      onAction();
    }
  }

  private focusChatView(): void {
    vscode.commands.executeCommand('studioCompanion.chatView.focus');
  }

  private async openWorkspaceFile(relPath: string): Promise<void> {
    if (!relPath) return;
    try {
      const uri = resolveWorkspaceUri(relPath);
      const doc = await vscode.workspace.openTextDocument(uri);
      await vscode.window.showTextDocument(doc, { preview: false });
    } catch (err) {
      vscode.window.showErrorMessage(`Could not open ${relPath}: ${err}`);
    }
  }

  private async openHandoffFile(): Promise<void> {
    try {
      const doc = await vscode.workspace.openTextDocument(getScratchFileUri('handoff.md'));
      await vscode.window.showTextDocument(doc, { preview: false });
    } catch (err) {
      vscode.window.showErrorMessage(`Could not open handoff.md: ${err}`);
    }
  }

  private async recordSnapshots(snapshots: FileSnapshot[]): Promise<void> {
    await this.changedFiles.recordSnapshots(snapshots, this.currentMode === 'express' ? 'Express' : 'Agent');
    this.emitChangedFiles();
  }

  private emitChangedFiles(): void {
    this.post({
      type: 'changedFilesUpdated',
      files: this.changedFiles.toWebviewPayload(),
      isExpress: this.currentMode === 'express',
    });
  }

  private async handleDiffChangedFile(filePath: string): Promise<void> {
    try {
      const opened = await this.changedFiles.openDiff(this.diffProvider, filePath);
      if (!opened) await this.openWorkspaceFile(filePath);
    } catch (err) {
      vscode.window.showErrorMessage(`Could not open diff for ${filePath}: ${err}`);
    }
  }

  private handleKeepChangedFile(filePath: string): void {
    this.changedFiles.keep(filePath);
    this.emitChangedFiles();
    void this.persistCurrentSession();
  }

  private async handleUndoChangedFile(filePath: string): Promise<void> {
    const ok = await this.changedFiles.undo(filePath);
    if (!ok) return;
    this.emitChangedFiles();
    void this.persistCurrentSession();
    this.post({ type: 'info', message: `Reverted ${filePath}.` });
  }

  private async handleUndoAllChangedFiles(): Promise<void> {
    const count = await this.changedFiles.undoAll();
    this.emitChangedFiles();
    void this.persistCurrentSession();
    this.post({ type: 'info', message: `Reverted ${count} file(s).` });
  }

  private syncActiveFile(): void {
    this.attachments.syncActiveFile();
  }

  private applyLoadedSession(session: ChatSession): void {
    this.currentSessionId = session.id;
    this.currentSessionCreatedAt = session.createdAt;
    this.currentMode = session.mode || this.currentMode;
    this.currentMethodology = session.methodology || 'standard';
    if (session.selectedModelId) {
      this.selectedModelId = session.selectedModelId;
    }
    this.history = session.history || [];
    this.uiMessages = session.uiMessages || [];
    this.lastPromptTokens = session.lastPromptTokens ?? null;
    this.awaitingExpressPlanConfirm = false;
    this.snapshotHistory.clear();
    this.changedFiles.restore(
      (session.pendingChanges || [])
        .filter((ch) => ch && typeof ch.filePath === 'string')
        .map((ch) => ({
          filePath: ch.filePath,
          existed: Boolean(ch.existed),
          previousContent: typeof ch.previousContent === 'string' ? ch.previousContent : '',
          added: Number(ch.added || 0),
          removed: Number(ch.removed || 0),
          status: ch.status === 'kept' ? 'kept' : 'pending',
        }))
    );
  }

  private async persistCurrentSession(): Promise<void> {
    if (this.uiMessages.length === 0 && this.history.length === 0) return;
    if (!this.currentSessionId) {
      this.currentSessionId = createSessionId(this.currentSessionCreatedAt);
    }
    await saveSession({
      id: this.currentSessionId,
      title: generateSessionTitle(this.uiMessages, this.history),
      createdAt: this.currentSessionCreatedAt,
      updatedAt: Date.now(),
      mode: this.currentMode,
      methodology: this.currentMethodology,
      selectedModelId: this.selectedModelId,
      history: this.history,
      uiMessages: this.uiMessages,
      lastPromptTokens: this.lastPromptTokens,
      pendingChanges: this.changedFiles.getAll(),
    });
  }


  private async handleToggleMic(): Promise<void> {
    if (!this.micRecorder.isRecording()) {
      try {
        await this.micRecorder.start();
        this.post({ type: 'micState', state: 'recording' });
      } catch (err) {
        this.post({ type: 'micState', state: 'idle' });
        failLoudly('STT', 'Could not start microphone recording', err, {
          postToWebview: (m) => this.post(m),
        });
      }
      return;
    }

    this.post({ type: 'micState', state: 'transcribing' });
    try {
      const text = await this.micRecorder.stopAndTranscribe();
      if (text) {
        this.post({ type: 'sttTranscript', text });
      } else {
        this.post({ type: 'info', message: 'No speech detected.' });
      }
    } catch (err) {
      failLoudly('STT', 'Speech-to-text failed', err, {
        postToWebview: (m) => this.post(m),
      });
    } finally {
      this.post({ type: 'micState', state: 'idle' });
    }
  }

  private async handleOpenContextConfig(): Promise<void> {
    const uri = await ensureContextConfig();
    if (!uri) {
      vscode.window.showInformationMessage(
        'Open a workspace folder to edit .studio_companion/config/context_config.json.'
      );
      return;
    }
    const doc = await vscode.workspace.openTextDocument(uri);
    await vscode.window.showTextDocument(doc, { preview: false });
  }

  private resetActiveSessionView(): void {
    this.abortController?.abort();
    this.currentSessionId = null;
    this.currentSessionCreatedAt = Date.now();
    this.history = [];
    this.uiMessages = [];
    this.lastPromptTokens = null;
    this.awaitingExpressPlanConfirm = false;
    this.snapshotHistory.clear();
    this.changedFiles.clear();
    void clearLastEdited();
    this.post({
      type: 'restoreSession',
      session: {
        id: null,
        title: 'New Chat',
        mode: this.currentMode,
        methodology: this.currentMethodology,
        uiMessages: [],
      },
    });
    this.emitChangedFiles();
    this.emitContextUsage();
  }

  private async handleShowSessions(): Promise<void> {
    await showSessionsQuickPick({
      currentSessionId: this.currentSessionId,
      persistCurrentSession: () => this.persistCurrentSession(),
      resetActiveSessionView: () => this.resetActiveSessionView(),
      onSelectSession: (session) => {
        this.abortController?.abort();
        this.applyLoadedSession(session);
        this.post({ type: 'initMode', mode: this.currentMode, methodology: this.currentMethodology });
        this.post({
          type: 'restoreSession',
          session: {
            id: this.currentSessionId,
            title: session.title,
            mode: this.currentMode,
            methodology: this.currentMethodology,
            uiMessages: this.uiMessages,
          },
        });
        if (this.selectedModelId) {
          this.post({ type: 'models', models: this.models, selectedModelId: this.selectedModelId });
        }
        this.emitChangedFiles();
        this.emitContextUsage();
      },
    });
  }

  private async handlePushExpressBranch(branchName: string): Promise<void> {
    try {
      this.post({ type: 'agentStatus', status: `Pushing ${branchName || 'branch'} to origin...`, phase: 'GIT' });
      const out = await pushGitBranch(branchName || undefined);
      this.uiMessages.push({ type: 'info', text: out });
      this.post({ type: 'info', message: out });
      void this.notifyUser('info', `Studio Companion: Pushed ${branchName || 'branch'} to origin.`);
      await this.persistCurrentSession();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.post({ type: 'error', message: `Git push failed: ${msg}` });
    }
  }

  private async runInteractiveDiscoveryIfNeeded(
    modelId: string,
    userPrompt: string,
    attachedContext: string,
    signal: AbortSignal
  ): Promise<string> {
    if (this.currentMethodology === 'standard') return '';
    const doubt: InteractiveDoubt | null = await runMethodologyDiscovery(
      this.client,
      modelId,
      this.currentMethodology,
      userPrompt,
      attachedContext,
      signal,
      (s, phase) => this.post({ type: 'agentStatus', status: s, phase })
    );
    if (!doubt) return '';

    const label = getMethodologyLabel(this.currentMethodology);
    this.post({
      type: 'methodologyDoubt',
      methodology: this.currentMethodology,
      label,
      doubt,
    });
    void this.notifyUser(
      'info',
      `Studio Companion (${label}): Please confirm test/design cases in chat before continuing.`,
      'Open Chat',
      () => this.focusChatView()
    );

    const answer = await new Promise<{ skipped: boolean; selected: string[]; otherText: string }>(
      (resolve, reject) => {
        const onAbort = () => {
          this.pendingDoubt = undefined;
          const err = new Error('Aborted');
          err.name = 'AbortError';
          reject(err);
        };
        if (signal.aborted) {
          onAbort();
          return;
        }
        signal.addEventListener('abort', onAbort, { once: true });
        this.pendingDoubt = (ans) => {
          signal.removeEventListener('abort', onAbort);
          resolve(ans);
        };
      }
    );

    return saveDiscoveryToScratchpad(this.currentMethodology, doubt, answer);
  }

  private getActiveContextLength(): number {
    const model = this.models.find((m) => m.id === this.selectedModelId);
    const detected = model?.active_context_length ?? null;
    return resolveEffectiveContextLength(this.selectedModelId, detected, this.contextConfig);
  }

  private emitContextUsage(): void {
    const model = this.models.find((m) => m.id === this.selectedModelId);
    const maxTokens = this.getActiveContextLength();
    const modelMaxTokens = model?.max_context_length ?? null;
    const perModelLimit = this.selectedModelId
      ? (this.contextConfig.model_context_limits[this.selectedModelId] ?? null)
      : null;
    const manualLimit = perModelLimit ?? this.contextConfig.manual_context_limit;
    const sysTokens = estimateTextTokens(getMessageTextContent(buildSystemPrompt(this.currentMode, this.currentMethodology).content));
    const historyTokens = estimateHistoryTokens(this.history);
    const attachmentTokens = this.attachments.getEstimatedTokens();
    const estimatedTotal = sysTokens + historyTokens + attachmentTokens;
    const totalTokens =
      this.lastPromptTokens !== null
        ? Math.max(this.lastPromptTokens, estimatedTotal)
        : estimatedTotal;

    this.post({
      type: 'contextUsage',
      totalTokens,
      maxTokens,
      modelMaxTokens,
      manualLimit,
      systemTokens: sysTokens,
      historyTokens,
      attachmentTokens,
    });
  }

  private async emitPersonas(): Promise<void> {
    try {
      const personas = await listPersonas();
      this.post({
        type: 'personas',
        personas: personas.map((p) => ({ id: p.id, name: p.name, description: p.description })),
      });
    } catch (err) {
      logWarn('Personas', 'Failed emitting personas', err);
    }
  }

  private async emitWorkspaceFiles(): Promise<void> {
    try {
      const uris = await vscode.workspace.findFiles(
        '**/*',
        '**/{node_modules,.git,dist,__pycache__,.venv}/**',
        500
      );
      const files = uris
        .map((u) => vscode.workspace.asRelativePath(u, false))
        .sort((a, b) => a.localeCompare(b));
      this.post({ type: 'workspaceFiles', files });
    } catch (err) {
      logWarn('WorkspaceFiles', 'Failed listing workspace files', err);
    }
  }

  private async insertCodeAtCursor(code: string): Promise<void> {
    const editor = vscode.window.activeTextEditor;
    if (!editor) {
      vscode.window.showInformationMessage('Open an editor to insert code.');
      return;
    }
    await editor.edit((editBuilder) => {
      editBuilder.replace(editor.selection, code);
    });
  }

  private async handleLoadModel(modelId: string): Promise<void> {
    try {
      this.post({ type: 'modelBusy', busy: true });
      this.contextConfig = await readContextConfig();
      const perModel = this.contextConfig.model_context_limits[modelId] ?? null;
      const targetCtx =
        perModel ??
        this.contextConfig.manual_context_limit ??
        this.contextConfig.lmstudio_load_defaults.context_length ??
        this.contextConfig.default_context_limit;
      await this.client.loadModel(modelId, targetCtx, this.contextConfig.lmstudio_load_defaults);
      this.selectedModelId = modelId;
      logInfo('LoadModel', `Loaded ${modelId}`);
      await this.refreshModels();
    } catch (err) {
      failLoudly('LoadModel', `Failed to load model "${modelId}"`, err, {
        postToWebview: (m) => this.post(m),
      });
    } finally {
      this.post({ type: 'modelBusy', busy: false });
    }
  }

  private async handleUnloadModel(instanceId: string): Promise<void> {
    try {
      this.post({ type: 'modelBusy', busy: true });
      await this.client.unloadModel(instanceId);
      logInfo('UnloadModel', `Unloaded ${instanceId}`);
      await this.refreshModels();
    } catch (err) {
      failLoudly('UnloadModel', `Failed to unload model "${instanceId}"`, err, {
        postToWebview: (m) => this.post(m),
      });
    } finally {
      this.post({ type: 'modelBusy', busy: false });
    }
  }

  private async runCompaction(customFocus?: string): Promise<void> {
    if (!this.selectedModelId) {
      this.post({ type: 'error', message: 'Select a model before compacting.' });
      return;
    }
    if (this.history.length < 2) {
      this.post({ type: 'info', message: 'Conversation is already short enough—nothing to compact.' });
      return;
    }
    this.post({ type: 'compacting', active: true });
    try {
      const outcome = await compactConversation(
        this.client,
        this.selectedModelId,
        this.history,
        customFocus
      );
      if (outcome) {
        this.history = outcome.newHistory;
        this.lastPromptTokens = null;
        this.uiMessages.push({ type: 'compacted', compactResult: outcome.result });
        this.post({ type: 'compacted', result: outcome.result });
        this.emitContextUsage();
        await this.persistCurrentSession();
      }
    } catch (err) {
      failLoudly('Compaction', 'Conversation compaction failed', err, {
        postToWebview: (m) => this.post(m),
      });
    } finally {
      this.post({ type: 'compacting', active: false });
    }
  }

  private async executeApprovedExpressPlan(): Promise<void> {
    if (!this.selectedModelId) return;
    this.awaitingExpressPlanConfirm = false;
    this.history = [];
    this.lastPromptTokens = null;
    this.emitContextUsage();

    const turnId = `express_${Date.now()}`;
    void appendWorkLog({
      phase: 'EXPRESS',
      action: `Started Express execution (model=${this.selectedModelId}, methodology=${this.currentMethodology})`,
    });
    this.abortController = new AbortController();
    this.post({ type: 'generationStart', turnId, phase: 'EXPRESS' });

    try {
      const summary = await runExpressWorkerLoop(
        this.client,
        this.diffProvider,
        this.selectedModelId,
        this.abortController.signal,
        {
          onStatus: (status, phase) => this.post({ type: 'agentStatus', status, phase }),
          onClearContext: (reason) => {
            this.history = [];
            this.lastPromptTokens = null;
            this.emitContextUsage();
            this.post({ type: 'info', message: `Context cleared · ${reason}` });
          },
          onProgress: (info) => this.post({ type: 'expressProgress', ...info }),
          onReasoning: (delta) => this.post({ type: 'reasoningToken', delta }),
          onToken: (delta) => this.post({ type: 'streamToken', delta }),
          onAssistantTurnEnd: () => this.post({ type: 'assistantTurnEnd' }),
          onToolStart: (call, requiresApproval, previewDiff, guardrailReason, isEscalation) => {
            this.post({ type: 'toolStart', call, requiresApproval, previewDiff, guardrailReason, isEscalation });
            if (requiresApproval) {
              void this.notifyUser(
                isEscalation ? 'warn' : 'info',
                isEscalation
                  ? `Studio Companion: ${guardrailReason || call.function.name} — Human approval required.`
                  : `Studio Companion: Approve ${call.function.name} in chat to continue.`,
                'Open Chat',
                () => this.focusChatView()
              );
            }
          },
          onToolFinish: (callId, result, diff) =>
            this.post({ type: 'toolFinish', callId, result, diff }),
          requestApproval: (call: ToolCall) =>
            new Promise<boolean>((resolve) => {
              this.pendingApprovals.set(call.id, resolve);
            }),
          onSnapshots: async (snapshots) => {
            this.snapshotHistory.set(turnId, snapshots);
            await this.recordSnapshots(snapshots);
          },
          requestEscalation: (info) =>
            new Promise((resolve) => {
              this.pendingEscalation = resolve;
              this.post({ type: 'expressEscalation', ...info });
              void this.notifyUser(
                'warn',
                `Studio Companion: Express escalated after ${info.attempts} failed attempts on "${info.taskTitle}".`,
                'Open Chat',
                () => this.focusChatView()
              );
            }),
        },
        this.currentMethodology,
        activePersona
      );

      const doneMsg = summary.stoppedEarly
        ? `Express paused (${summary.completed}/${summary.total} tasks completed).`
        : `Express complete (${summary.completed}/${summary.total} tasks finished).`;
      this.post({ type: 'agentStatus', status: 'Summarizing completed work...', phase: 'SUMMARY' });
      const touchedFiles = this.changedFiles.getKeys();
      const finalSummary = await summarizeExpressCompletion(
        this.client,
        this.selectedModelId,
        touchedFiles,
        this.abortController.signal
      );
      this.post({ type: 'streamToken', delta: finalSummary });
      this.post({ type: 'assistantTurnEnd' });
      void appendWorkLog({
        phase: 'EXPRESS',
        action: doneMsg,
        detail: touchedFiles.length > 0 ? `Touched: ${touchedFiles.join(', ')}` : undefined,
      });
      if (!summary.stoppedEarly) {
        void markLastEditedCompleted();
      }
      this.post({ type: 'info', message: doneMsg });
      if (summary.branchName && summary.commitCount > 0) {
        this.post({
          type: 'expressPushReady',
          branchName: summary.branchName,
          commitCount: summary.commitCount,
        });
      }
      void this.notifyUser('info', `Studio Companion: ${doneMsg}`, 'Open Chat', () =>
        this.focusChatView()
      );
    } catch (err) {
      if (!(err instanceof Error && err.name === 'AbortError')) {
        void appendWorkLog({ phase: 'ERROR', action: 'Express execution failed', detail: err instanceof Error ? err.message : String(err) });
        failLoudly('Express', 'Express execution failed', err, {
          postToWebview: (m) => this.post(m),
        });
      }
    } finally {
      this.abortController = undefined;
      this.post({ type: 'generationEnd', turnId });
      this.emitContextUsage();
    }
  }


  private async ensureProjectGuidanceIfNeeded(modelId: string): Promise<void> {
    if (this.guidancePromptedThisSession || this.currentMode === 'readonly') return;
    if (!vscode.workspace.workspaceFolders?.length) return;
    this.guidancePromptedThisSession = true;
    if (await hasGuidanceOrRuleset()) return;

    const choice = await vscode.window.showInformationMessage(
      'Studio Companion: No project guidance found. Add custom rules or generate stack best practices?',
      'Accept Defaults (Best Practices)',
      'Add Custom Rules',
      'Skip'
    );

    if (choice === 'Accept Defaults (Best Practices)') {
      this.post({ type: 'agentStatus', status: 'Generating project guidance.md...', phase: 'GUIDANCE' });
      await generateGuidanceFromRuleset(this.client, modelId);
      this.post({ type: 'agentStatus', status: '', phase: '' });
      vscode.window.showInformationMessage(
        'Studio Companion: Created .studio_companion/scratch_pad/guidance.md with stack best practices.'
      );
    } else if (choice === 'Add Custom Rules') {
      const uri = await ensureRulesetFile();
      if (uri) {
        const doc = await vscode.workspace.openTextDocument(uri);
        await vscode.window.showTextDocument(doc, { preview: false });
        vscode.window.showInformationMessage(
          'Edit .studio_companion/config/ruleset.md and save — Studio Companion will distill it into guidance.md automatically.'
        );
      }
    }
  }

  private async promptForTargetFolderIfUnspecified(userText: string): Promise<string | null> {
    const folders = vscode.workspace.workspaceFolders;
    if (!folders || folders.length === 0) {
      const pick = await vscode.window.showInformationMessage(
        'No project folder is open. Which folder would you like to work with?',
        'Choose Folder',
        'Cancel'
      );
      if (pick === 'Choose Folder') {
        const chosen = await vscode.window.showOpenDialog({
          canSelectFolders: true,
          canSelectFiles: false,
          canSelectMany: false,
          openLabel: 'Open Folder',
        });
        if (chosen && chosen[0]) {
          await vscode.commands.executeCommand('vscode.openFolder', chosen[0]);
        }
      }
      return null;
    }

    if (this.currentMode === 'readonly') return null;

    const wantsFolderChange =
      /\b(change|switch|different|another|other|new)\s+(folder|directory|dir|repo|workspace|project)\b/i.test(userText) ||
      /\bwork\s+(in|on|with)\s+(?:a\s+)?(different|another|other|new)\s+(folder|directory|dir)\b/i.test(userText);

    const savedFolder = await getSavedTargetFolder();
    if (savedFolder && !wantsFolderChange) {
      return savedFolder;
    }

    if (!wantsFolderChange) {
      if (this.manualFiles.length > 0) return null;
      const hasExplicitDirection =
        /@\S+/.test(userText) ||
        /[\/\\]/.test(userText) ||
        /\b[a-zA-Z0-9_-]+\.(ts|js|tsx|jsx|py|rs|go|java|cpp|c|h|md|json|yaml|yml|toml|html|css)\b/i.test(userText);
      if (hasExplicitDirection) return null;
    }

    const candidates: Array<{ label: string; description?: string; targetPath: string }> = [];
    if (folders.length > 1) {
      for (const f of folders) {
        candidates.push({
          label: `$(folder) ${f.name}`,
          description: f.uri.fsPath,
          targetPath: f.name,
        });
      }
    } else {
      const root = folders[0];
      try {
        const entries = await vscode.workspace.fs.readDirectory(root.uri);
        const skip = new Set(['.git', 'node_modules', 'dist', '.studio_companion', 'target', '__pycache__', '.venv']);
        const subdirs = entries
          .filter(([name, kind]) => kind === vscode.FileType.Directory && !skip.has(name) && !name.startsWith('.'))
          .map(([name]) => name)
          .sort((a, b) => a.localeCompare(b));

        if (subdirs.length < 2) return null;

        candidates.push({
          label: `$(root-folder) Entire workspace (${root.name})`,
          description: 'Work across the whole repository',
          targetPath: '.',
        });
        for (const dir of subdirs.slice(0, 20)) {
          candidates.push({
            label: `$(folder) ${dir}/`,
            description: `Scope work to ${dir}/`,
            targetPath: `${dir}/`,
          });
        }
      } catch {
        return null;
      }
    }

    if (candidates.length === 0) return null;
    const picked = await vscode.window.showQuickPick(candidates, {
      placeHolder: wantsFolderChange
        ? 'Select the new folder you would like to work with'
        : 'Which folder would you like to work with? (saved in scratch_pad/target_folder.md)',
    });
    if (picked) {
      await setSavedTargetFolder(picked.targetPath);
      return picked.targetPath;
    }
    return savedFolder;
  }

  private async handleUserMessage(
    modelId: string,
    mode: AgentMode,
    methodology: MethodologyMode,
    text: string,
    attachment?: { filePath: string; languageId: string; startLine: number; endLine: number; text: string }
  ): Promise<void> {
    if (!modelId) {
      this.post({ type: 'error', message: 'Select a model in LM Studio first.' });
      return;
    }

    this.selectedModelId = modelId;
    this.currentMode = mode;
    this.currentMethodology = methodology;

    const trimmedCmd = text.trim().toLowerCase();
    if (trimmedCmd === '/clear' || trimmedCmd.startsWith('/clear ')) {
      this.stickyPersonaId = null;
      this.attachments.clearManualAndImages();
      this.resetActiveSessionView();
      await clearSessionScratchFiles();
      this.attachments.emitAttachments();
      this.emitContextUsage();
      void appendWorkLog({ phase: 'SYSTEM', action: 'Executed /clear (reset chat, attachments, and scratchpad)' });
      this.post({ type: 'info', message: 'Cleared chat history, attached files, and scratchpad context.' });
      return;
    }

    if (trimmedCmd.startsWith('/compact')) {
      const focus = text.trim().slice('/compact'.length).trim();
      await this.runCompaction(focus);
      return;
    }

    if (trimmedCmd.startsWith('/theme')) {
      const arg = text.trim().slice('/theme'.length).trim();
      const cfg = await writeThemeSelection(normalizeThemeName(arg));
      this.post({ type: 'themeChanged', theme: cfg.theme, fontFamily: cfg.fontFamily, overrides: cfg.overrides });
      this.post({ type: 'info', message: `Switched panel theme to "${cfg.theme}".` });
      return;
    }

    if (trimmedCmd.startsWith('/persona')) {
      const arg = text.trim().slice('/persona'.length).trim().replace(/^#/, '');
      if (!arg || arg.toLowerCase() === 'off' || arg.toLowerCase() === 'none') {
        this.stickyPersonaId = null;
        this.post({ type: 'info', message: 'Cleared sticky persona.' });
        return;
      }
      const all = await listPersonas();
      const match = all.find((x) => x.id.toLowerCase() === arg.toLowerCase());
      if (!match) {
        this.post({ type: 'error', message: `Persona "${arg}" not found in .studio_companion/personas/.` });
        return;
      }
      this.stickyPersonaId = match.id;
      this.post({ type: 'info', message: `Pinned sticky persona: #${match.id} (${match.name}). Use /persona off to clear.` });
      return;
    }

    if (trimmedCmd === '/ruleset') {
      const uri = await ensureRulesetFile();
      if (uri) {
        const doc = await vscode.workspace.openTextDocument(uri);
        await vscode.window.showTextDocument(doc, { preview: false });
      }
      return;
    }

    if (trimmedCmd === '/export') {
      await this.exportChatMarkdown();
      return;
    }

    await this.ensureProjectGuidanceIfNeeded(modelId);
    const { persona: activePersona, cleanedText: promptWithoutPersona } = await resolvePersonaFromPrompt(text, this.stickyPersonaId);
    const turnModelId =
      activePersona?.model && this.models.some((m) => m.id === activePersona.model)
        ? activePersona.model
        : modelId;
    const effectivePrompt = activePersona ? promptWithoutPersona : text;
    this.syncActiveFile();
    const contextBlocks = this.attachments.buildContextBlocks(attachment);
    const targetFolder = await this.promptForTargetFolderIfUnspecified(text);
    if (targetFolder && targetFolder !== '.') {
      contextBlocks.unshift(`Target Folder Selected by User: ${targetFolder}`);
    }
    const attachedContext = contextBlocks.join('\n\n');

    if (mode === 'express') {
      this.abortController = new AbortController();
      const turnId = `plan_${Date.now()}`;
      this.post({ type: 'generationStart', turnId, phase: 'PLANNING' });
      try {
        const discoveryContext = this.awaitingExpressPlanConfirm
          ? ''
          : await this.runInteractiveDiscoveryIfNeeded(
              modelId,
              text,
              attachedContext,
              this.abortController.signal
            );
        const outcome = this.awaitingExpressPlanConfirm
          ? await refineExpressPlan(
              this.client,
              modelId,
              text,
              this.abortController.signal,
              (s, phase) => this.post({ type: 'agentStatus', status: s, phase }),
              this.currentMethodology
            )
          : await runExpressPlanner(
              this.client,
              turnModelId,
              this.getActiveContextLength(),
              effectivePrompt,
              attachedContext,
              this.abortController.signal,
              (s, phase) => this.post({ type: 'agentStatus', status: s, phase }),
              this.currentMethodology,
              discoveryContext,
              activePersona
            );

        this.history = [];
        this.lastPromptTokens = null;
        this.emitContextUsage();

        if (!outcome.canProceed) {
          this.awaitingExpressPlanConfirm = false;
          this.post({ type: 'error', message: outcome.blockerReason || 'Task too large for context.' });
          void this.notifyUser(
            'warn',
            'Studio Companion: Task exceeds context budget—please split it manually.',
            'Open Chat',
            () => this.focusChatView()
          );
        } else {
          this.awaitingExpressPlanConfirm = true;
          this.post({
            type: 'expressPlanReady',
            userOutcome: outcome.userOutcome,
            methodology: outcome.methodology,
            methodologyLabel: getMethodologyLabel(outcome.methodology),
            assumptions: outcome.assumptions,
            tasks: outcome.tasks,
          });
          void this.notifyUser(
            'info',
            `Studio Companion: Express plan ready (${outcome.tasks.length} steps).`,
            'Review Plan',
            () => this.focusChatView()
          );
        }
      } catch (err) {
        if (!(err instanceof Error && err.name === 'AbortError')) {
          this.post({ type: 'error', message: err instanceof Error ? err.message : String(err) });
        }
      } finally {
        this.abortController = undefined;
        this.post({ type: 'generationEnd', turnId });
      }
      return;
    }

    this.contextConfig = await readContextConfig();
    const threshold = this.contextConfig.auto_compact_threshold;
    const maxTokens = this.getActiveContextLength();
    const sysTokens = estimateTextTokens(getMessageTextContent(buildSystemPrompt(mode).content));
    const currentUsed = Math.max(
      this.lastPromptTokens ?? 0,
      sysTokens + estimateHistoryTokens(this.history) + estimateTextTokens(attachedContext)
    );
    if (maxTokens && currentUsed >= maxTokens * threshold && this.history.length >= 2) {
      await this.runCompaction();
    }

    const turnId = `turn_${Date.now()}`;
    this.uiMessages.push({ type: 'user', text });
    void appendWorkLog({
      phase: this.currentMode.toUpperCase(),
      action: `User request (model=${modelId}, methodology=${this.currentMethodology})`,
      detail: text.slice(0, 300),
    });
    this.abortController = new AbortController();

    this.post({ type: 'generationStart', turnId, phase: mode.toUpperCase() });
    let discoveryContext = '';
    if (mode !== 'readonly' && this.currentMethodology !== 'standard') {
      try {
        discoveryContext = await this.runInteractiveDiscoveryIfNeeded(
          modelId,
          text,
          attachedContext,
          this.abortController.signal
        );
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          this.abortController = undefined;
          this.post({ type: 'generationEnd', turnId });
          return;
        }
      }
    }

    const combinedContext = [attachedContext, discoveryContext].filter(Boolean).join('\n\n');
    const userText = combinedContext ? `${effectivePrompt}\n\n${combinedContext}` : effectivePrompt;
    const turnImages = [...this.attachments.attachedImages];
    if (turnImages.length > 0) {
      const parts: ChatContentPart[] = [
        { type: 'text', text: userText },
        ...turnImages.map((img) => ({
          type: 'image_url' as const,
          image_url: { url: img.dataUrl },
        })),
      ];
      this.history.push({ role: 'user', content: parts });
      this.attachments.attachedImages = [];
      this.attachments.emitAttachments();
    } else {
      this.history.push({ role: 'user', content: userText });
    }
    this.emitContextUsage();

    let editedFileCount = 0;
    let turnReasoning = '';
    let turnAssistant = '';
    const flushTurnBuffers = () => {
      if (turnReasoning.trim()) {
        this.uiMessages.push({ type: 'think', text: turnReasoning });
      }
      if (turnAssistant.trim()) {
        this.uiMessages.push({ type: 'assistant', text: turnAssistant });
      }
      turnReasoning = '';
      turnAssistant = '';
    };

    try {
      this.history = await runAgentLoop(
        this.client,
        this.diffProvider,
        turnModelId,
        mode,
        this.history,
        this.abortController.signal,
        {
          onStatus: (status) =>
            this.post({
              type: 'agentStatus',
              status: activePersona ? `#${activePersona.id} · ${status}` : status,
              phase: activePersona ? `#${activePersona.id.toUpperCase()}` : mode.toUpperCase(),
            }),
          onReasoning: (delta) => {
            turnReasoning += delta;
            this.post({ type: 'reasoningToken', delta });
          },
          onToken: (delta) => {
            turnAssistant += delta;
            this.post({ type: 'streamToken', delta });
          },
          onAssistantTurnEnd: () => {
            flushTurnBuffers();
            this.post({ type: 'assistantTurnEnd' });
          },
          onToolStart: (
            call: ToolCall,
            requiresApproval: boolean,
            previewDiff?: DiffSummary,
            guardrailReason?: string,
            isEscalation?: boolean
          ) => {
            this.uiMessages.push({
              type: 'tool',
              callId: call.id,
              toolName: call.function.name,
              toolArgs: call.function.arguments || '{}',
              diff: previewDiff,
            });
            this.post({ type: 'toolStart', call, requiresApproval, previewDiff, guardrailReason, isEscalation });
            if (requiresApproval) {
              void this.notifyUser(
                isEscalation ? 'warn' : 'info',
                isEscalation
                  ? `Studio Companion: ${guardrailReason || call.function.name} — Human approval required.`
                  : `Studio Companion: Approve ${call.function.name} in chat to continue.`,
                'Open Chat',
                () => this.focusChatView()
              );
            }
          },
          onToolFinish: (callId: string, result: string, diff?: DiffSummary) => {
            const rec = [...this.uiMessages].reverse().find((m) => m.type === 'tool' && m.callId === callId);
            if (rec) {
              rec.toolResult = result;
              if (diff) rec.diff = diff;
            }
            this.post({ type: 'toolFinish', callId, result, diff });
          },
          onSnapshots: async (snapshots) => {
            editedFileCount = snapshots.length;
            this.snapshotHistory.set(turnId, snapshots);
            await this.recordSnapshots(snapshots);
          },
          onUsage: (usage) => {
            this.lastPromptTokens = usage.prompt_tokens;
            this.emitContextUsage();
          },
          requestApproval: (call: ToolCall) =>
            new Promise<boolean>((resolve) => {
              this.pendingApprovals.set(call.id, resolve);
            }),
        },
        this.currentMethodology
      );

      if (editedFileCount > 0) {
        void this.notifyUser(
          'info',
          `Studio Companion updated ${editedFileCount} file(s). Review changes in chat.`,
          'Review Changes',
          () => this.focusChatView()
        );
      }

      if (maxTokens && (this.lastPromptTokens ?? 0) >= maxTokens * threshold && this.history.length >= 2) {
        await this.runCompaction();
      }
    } catch (err) {
      if (!(err instanceof Error && err.name === 'AbortError')) {
        void appendWorkLog({ phase: 'ERROR', action: 'AgentTurn failed', detail: err instanceof Error ? err.message : String(err) });
        const fullMsg = failLoudly('AgentTurn', 'Request failed', err, {
          postToWebview: (m) => this.post(m),
        });
        this.uiMessages.push({ type: 'error', text: fullMsg });
      }
    } finally {
      flushTurnBuffers();
      this.abortController = undefined;
      this.post({ type: 'generationEnd', turnId });
      this.emitContextUsage();
      await this.persistCurrentSession();
    }
  }

  private async exportChatMarkdown(): Promise<void> {
    const root = vscode.workspace.workspaceFolders?.[0]?.uri;
    if (!root || this.uiMessages.length === 0) {
      this.post({ type: 'info', message: 'Nothing to export yet.' });
      return;
    }
    const dirUri = vscode.Uri.joinPath(root, '.studio_companion', 'exports');
    await vscode.workspace.fs.createDirectory(dirUri);
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const fileUri = vscode.Uri.joinPath(dirUri, `chat-${stamp}.md`);
    const lines: string[] = [
      `# Studio Companion Export (${new Date().toLocaleString()})`,
      '',
    ];
    for (const m of this.uiMessages) {
      if (m.type === 'user') lines.push(`## User\n\n${m.text}\n`);
      else if (m.type === 'assistant') lines.push(`## Assistant\n\n${m.text}\n`);
      else if (m.type === 'info') lines.push(`> _${m.text}_\n`);
    }
    await vscode.workspace.fs.writeFile(fileUri, Buffer.from(lines.join('\n'), 'utf8'));
    const doc = await vscode.workspace.openTextDocument(fileUri);
    await vscode.window.showTextDocument(doc, { preview: false });
  }

  private post(message: unknown): void {
    this.view?.webview.postMessage(message);
  }

}
