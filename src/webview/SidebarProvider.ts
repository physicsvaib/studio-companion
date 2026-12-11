import * as vscode from 'vscode';
import { LMStudioClient } from '../lmstudio/client';
import { failLoudly, logError, logInfo, logWarn, showLogs } from '../logger';
import { AgentMode, AttachedImageInfo, ChatContentPart, ChatMessage, InteractiveDoubt, LMStudioModel, MethodologyMode, ToolCall, getMessageTextContent } from '../lmstudio/types';
import {
  AttachedFileInfo,
  estimateTextTokens,
  getActiveFileSnapshot,
  getActiveSelection,
  readUriAsAttachment,
} from '../agent/context';
import { compactConversation, estimateHistoryTokens } from '../agent/compactor';
import { DiffContentProvider } from '../agent/diffProvider';
import { refineExpressPlan, runExpressPlanner, runExpressWorkerLoop, summarizeExpressCompletion } from '../agent/express';
import { buildSystemPrompt, runAgentLoop } from '../agent/loop';
import { appendLastEdited, appendWorkLog, clearLastEdited, clearSessionScratchFiles, getSavedTargetFolder, getScratchFileUri, markLastEditedCompleted, setSavedTargetFolder } from '../agent/scratchpad';
import { NativeMicRecorder } from '../agent/stt';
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
  deleteSession,
  deleteSessions,
  generateSessionTitle,
  listSessions,
  loadLatestSession,
  saveSession,
} from '../agent/sessions';
import {
  DiffSummary,
  FileSnapshot,
  computeFileDiffFromSnapshot,
  ensureTerminalConfig,
  openSnapshotDiff,
  pushGitBranch,
  resolveWorkspaceUri,
  revertSnapshots,
} from '../agent/tools';

interface ChangedFileRecord {
  filePath: string;
  existed: boolean;
  previousContent: string;
  added: number;
  removed: number;
  status: 'pending' | 'kept';
}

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

  private includeActiveFile = true;
  private activeFile: AttachedFileInfo | null = null;
  private manualFiles: AttachedFileInfo[] = [];
  private attachedImages: AttachedImageInfo[] = [];

  private abortController?: AbortController;
  private pendingApprovals = new Map<string, (approved: boolean) => void>();
  private pendingEscalation?: (d: { action: 'retry' | 'skip' | 'stop'; guidance?: string }) => void;
  private pendingDoubt?: (answer: { skipped: boolean; selected: string[]; otherText: string }) => void;
  private snapshotHistory = new Map<string, FileSnapshot[]>();
  private pendingChangedFiles = new Map<string, ChangedFileRecord>();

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
      })
    );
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

    webviewView.webview.html = this.getHtml(webviewView.webview);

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
          this.includeActiveFile = Boolean(msg.enabled);
          this.emitAttachments();
          this.emitContextUsage();
          break;

        case 'attachUris':
          await this.handleAttachUris(msg.uris as string[]);
          break;

        case 'attachDroppedContent':
          this.handleAttachDroppedContent(String(msg.name || 'dropped.txt'), String(msg.content || ''));
          break;

        case 'pickFiles':
          await this.handlePickFiles();
          break;

        case 'listWorkspaceFiles':
          await this.emitWorkspaceFiles();
          break;

        case 'attachRelativePaths':
          await this.handleAttachRelativePaths(Array.isArray(msg.paths) ? msg.paths.map(String) : []);
          break;

        case 'removeFile':
          this.manualFiles = this.manualFiles.filter((f) => f.id !== msg.id);
          this.emitAttachments();
          this.emitContextUsage();
          break;

        case 'attachImage':
          this.handleAttachImage(String(msg.name || 'image.png'), String(msg.mimeType || 'image/png'), String(msg.dataUrl || ''));
          break;

        case 'removeImage':
          this.attachedImages = this.attachedImages.filter((img) => img.id !== msg.id);
          this.emitAttachments();
          this.emitContextUsage();
          break;

        case 'attachSelection':
          this.attachActiveSelection();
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
          this.pendingChangedFiles.clear();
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
              this.pendingChangedFiles.delete(s.path);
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
          this.pendingChangedFiles.clear();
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
    for (const snap of snapshots) {
      if (!this.pendingChangedFiles.has(snap.path)) {
        this.pendingChangedFiles.set(snap.path, {
          filePath: snap.path,
          existed: snap.existed,
          previousContent: snap.previousContent,
          added: 0,
          removed: 0,
          status: 'pending',
        });
      }
      const record = this.pendingChangedFiles.get(snap.path)!;
      record.status = 'pending';
      const delta = await computeFileDiffFromSnapshot({
        path: record.filePath,
        existed: record.existed,
        previousContent: record.previousContent,
      });
      record.added = delta.added;
      record.removed = delta.removed;
    }
    await appendLastEdited(
      snapshots.map((s) => {
        const rec = this.pendingChangedFiles.get(s.path);
        return {
          path: s.path,
          existed: s.existed,
          added: rec?.added ?? 0,
          removed: rec?.removed ?? 0,
          source: this.currentMode === 'express' ? 'Express' : 'Agent',
        };
      })
    );
    this.emitChangedFiles();
  }

  private emitChangedFiles(): void {
    const files = Array.from(this.pendingChangedFiles.values()).map((f) => ({
      filePath: f.filePath,
      added: f.added,
      removed: f.removed,
      existed: f.existed,
      status: f.status,
    }));
    this.post({
      type: 'changedFilesUpdated',
      files,
      isExpress: this.currentMode === 'express',
    });
  }

  private async handleDiffChangedFile(filePath: string): Promise<void> {
    const rec = this.pendingChangedFiles.get(filePath);
    if (!rec) {
      await this.openWorkspaceFile(filePath);
      return;
    }
    try {
      await openSnapshotDiff(this.diffProvider, {
        path: rec.filePath,
        existed: rec.existed,
        previousContent: rec.previousContent,
      });
    } catch (err) {
      vscode.window.showErrorMessage(`Could not open diff for ${filePath}: ${err}`);
    }
  }

  private handleKeepChangedFile(filePath: string): void {
    this.pendingChangedFiles.delete(filePath);
    this.emitChangedFiles();
    void this.persistCurrentSession();
  }

  private async handleUndoChangedFile(filePath: string): Promise<void> {
    const rec = this.pendingChangedFiles.get(filePath);
    if (!rec) return;
    await revertSnapshots([
      { path: rec.filePath, existed: rec.existed, previousContent: rec.previousContent },
    ]);
    this.pendingChangedFiles.delete(filePath);
    this.emitChangedFiles();
    void this.persistCurrentSession();
    this.post({ type: 'info', message: `Reverted ${filePath}.` });
  }

  private async handleUndoAllChangedFiles(): Promise<void> {
    const snaps: FileSnapshot[] = Array.from(this.pendingChangedFiles.values()).map((r) => ({
      path: r.filePath,
      existed: r.existed,
      previousContent: r.previousContent,
    }));
    const count = await revertSnapshots(snaps);
    this.pendingChangedFiles.clear();
    this.emitChangedFiles();
    void this.persistCurrentSession();
    this.post({ type: 'info', message: `Reverted ${count} file(s).` });
  }

  private syncActiveFile(): void {
    this.activeFile = getActiveFileSnapshot();
    this.emitAttachments();
    this.emitContextUsage();
  }

  private emitAttachments(): void {
    this.post({
      type: 'attachmentsUpdated',
      activeFile: this.activeFile,
      includeActiveFile: this.includeActiveFile,
      manualFiles: this.manualFiles.map((f) => ({
        id: f.id,
        filePath: f.filePath,
        estimatedTokens: f.estimatedTokens,
      })),
      images: this.attachedImages.map((img) => ({
        id: img.id,
        name: img.name,
        dataUrl: img.dataUrl,
        estimatedTokens: img.estimatedTokens,
      })),
    });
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
    this.pendingChangedFiles.clear();
    for (const ch of session.pendingChanges || []) {
      if (ch && typeof ch.filePath === 'string') {
        this.pendingChangedFiles.set(ch.filePath, {
          filePath: ch.filePath,
          existed: Boolean(ch.existed),
          previousContent: typeof ch.previousContent === 'string' ? ch.previousContent : '',
          added: Number(ch.added || 0),
          removed: Number(ch.removed || 0),
          status: ch.status === 'kept' ? 'kept' : 'pending',
        });
      }
    }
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
      pendingChanges: Array.from(this.pendingChangedFiles.values()),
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
    this.pendingChangedFiles.clear();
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
    await this.persistCurrentSession();

    type SessionPickItem = vscode.QuickPickItem & {
      kindAction?: 'deleteAllOlder' | 'deleteMulti';
      session?: ChatSession;
    };

    const buildItems = (sessions: ChatSession[]): SessionPickItem[] => {
      const items: SessionPickItem[] = [];
      const olderCount = sessions.filter((s) => s.id !== this.currentSessionId).length;
      if (olderCount > 0) {
        items.push({
          label: `$(trash) Delete All Older Sessions (${olderCount})`,
          description: 'Keep only the current active session',
          kindAction: 'deleteAllOlder',
          alwaysShow: true,
        });
      }
      if (sessions.length > 0) {
        items.push({
          label: '$(checklist) Select Sessions to Delete...',
          description: 'Multi-select sessions to remove',
          kindAction: 'deleteMulti',
          alwaysShow: true,
        });
        items.push({ label: 'Saved Sessions', kind: vscode.QuickPickItemKind.Separator });
      }
      for (const s of sessions) {
        const userCount = s.uiMessages.filter((m) => m.type === 'user').length;
        const isCurrent = s.id === this.currentSessionId;
        items.push({
          label: `${isCurrent ? '$(check) ' : ''}${s.title}`,
          description: `${s.mode} · ${userCount} msg${userCount === 1 ? '' : 's'} · ${new Date(s.updatedAt).toLocaleString()}`,
          detail: s.id,
          session: s,
          buttons: [
            {
              iconPath: new vscode.ThemeIcon('trash'),
              tooltip: 'Delete this session',
            },
          ],
        });
      }
      return items;
    };

    let sessions = await listSessions();
    if (sessions.length === 0) {
      vscode.window.showInformationMessage('No saved sessions in .studio_companion/sessions/ yet.');
      return;
    }

    const qp = vscode.window.createQuickPick<SessionPickItem>();
    qp.title = 'Studio Companion Sessions (.studio_companion/sessions/)';
    qp.placeholder = 'Select a session to switch, or click the trash icon to delete';
    qp.items = buildItems(sessions);

    qp.onDidTriggerItemButton(async (ev) => {
      const target = ev.item.session;
      if (!target) return;
      const ok = await deleteSession(target.id);
      if (ok) {
        if (target.id === this.currentSessionId) {
          this.resetActiveSessionView();
        }
        sessions = await listSessions();
        if (sessions.length === 0) {
          qp.hide();
          vscode.window.showInformationMessage('All saved sessions deleted.');
        } else {
          qp.items = buildItems(sessions);
        }
      }
    });

    qp.onDidAccept(async () => {
      const picked = qp.selectedItems[0];
      if (!picked) return;

      if (picked.kindAction === 'deleteAllOlder') {
        const olderIds = sessions.filter((s) => s.id !== this.currentSessionId).map((s) => s.id);
        if (olderIds.length === 0) return;
        qp.hide();
        const confirm = await vscode.window.showWarningMessage(
          `Delete ${olderIds.length} older session(s) from .studio_companion/sessions/?`,
          { modal: true },
          'Delete'
        );
        if (confirm === 'Delete') {
          const count = await deleteSessions(olderIds);
          vscode.window.showInformationMessage(`Deleted ${count} older session(s).`);
        }
        return;
      }

      if (picked.kindAction === 'deleteMulti') {
        qp.hide();
        const multiItems = sessions.map((s) => ({
          label: `${s.id === this.currentSessionId ? '$(check) ' : ''}${s.title}`,
          description: `${s.mode} · ${new Date(s.updatedAt).toLocaleString()}`,
          detail: s.id,
          picked: s.id !== this.currentSessionId,
          sessionId: s.id,
        }));
        const toDelete = await vscode.window.showQuickPick(multiItems, {
          canPickMany: true,
          placeHolder: 'Select sessions to delete (older sessions pre-selected)',
        });
        if (!toDelete || toDelete.length === 0) return;
        const count = await deleteSessions(toDelete.map((x) => x.sessionId));
        if (this.currentSessionId && toDelete.some((x) => x.sessionId === this.currentSessionId)) {
          this.resetActiveSessionView();
        }
        vscode.window.showInformationMessage(`Deleted ${count} session(s).`);
        return;
      }

      if (!picked.session) return;
      qp.hide();

      this.abortController?.abort();
      this.applyLoadedSession(picked.session);
      this.post({ type: 'initMode', mode: this.currentMode, methodology: this.currentMethodology });
      this.post({
        type: 'restoreSession',
        session: {
          id: this.currentSessionId,
          title: picked.session.title,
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
    });

    qp.onDidHide(() => qp.dispose());
    qp.show();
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
    const activeTokens =
      this.includeActiveFile && this.activeFile ? this.activeFile.estimatedTokens : 0;
    const manualTokens = this.manualFiles.reduce((acc, f) => acc + f.estimatedTokens, 0) + this.attachedImages.reduce((acc, img) => acc + img.estimatedTokens, 0);
    const attachmentTokens = activeTokens + manualTokens;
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

  private async handleAttachRelativePaths(paths: string[]): Promise<void> {
    let attachedCount = 0;
    const failed: string[] = [];
    for (const rel of paths) {
      try {
        const trimmed = rel.trim();
        if (!trimmed) continue;
        const uri = resolveWorkspaceUri(trimmed);
        if (await this.tryAttachUriAsImage(uri)) {
          attachedCount++;
          continue;
        }
        if (this.manualFiles.some((f) => f.id === uri.toString())) continue;
        const info = await readUriAsAttachment(uri);
        if (info) {
          this.manualFiles.push(info);
          attachedCount++;
        } else {
          failed.push(`${trimmed} (not a readable text file)`);
        }
      } catch (err) {
        logWarn('AttachRelativePath', `Failed attaching ${rel}`, err);
        failed.push(`${rel} (${err instanceof Error ? err.message : String(err)})`);
      }
    }
    if (attachedCount > 0) {
      this.emitAttachments();
      this.emitContextUsage();
    } else if (failed.length > 0) {
      failLoudly('AttachRelativePath', `Could not attach ${failed.join(', ')}`, new Error(failed[0]), {
        postToWebview: (m) => this.post(m),
      });
    }
  }


  private handleAttachImage(name: string, mimeType: string, dataUrl: string): void {
    if (!dataUrl || !dataUrl.startsWith('data:image/')) return;
    const id = `img:${name}:${dataUrl.length}:${Date.now()}`;
    this.attachedImages.push({
      id,
      name,
      mimeType,
      dataUrl,
      estimatedTokens: 512,
    });
    this.emitAttachments();
    this.emitContextUsage();
    const model = this.models.find((m) => m.id === this.selectedModelId);
    if (model && model.vision === false) {
      this.post({
        type: 'info',
        message: `Attached image ${name}. Note: "${model.id}" may not support vision (VLM).`,
      });
    } else {
      this.post({ type: 'info', message: `Attached image ${name} to context.` });
    }
  }

  private async tryAttachUriAsImage(uri: vscode.Uri): Promise<boolean> {
    const ext = uri.path.split('.').pop()?.toLowerCase() || '';
    const mimeByExt: Record<string, string> = {
      png: 'image/png',
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      webp: 'image/webp',
      gif: 'image/gif',
      bmp: 'image/bmp',
    };
    const mime = mimeByExt[ext];
    if (!mime) return false;
    const bytes = await vscode.workspace.fs.readFile(uri);
    const dataUrl = `data:${mime};base64,${Buffer.from(bytes).toString('base64')}`;
    const name = uri.path.split('/').pop() || `image.${ext}`;
    this.handleAttachImage(name, mime, dataUrl);
    return true;
  }

  private async handleAttachUris(rawUris: string[]): Promise<void> {
    let attachedCount = 0;
    const failed: string[] = [];
    for (const raw of rawUris) {
      try {
        const trimmed = raw.trim();
        if (!trimmed) continue;
        let uri: vscode.Uri;
        if (trimmed.includes('://')) {
          uri = vscode.Uri.parse(trimmed);
        } else if (trimmed.startsWith('/') || /^[a-zA-Z]:[\\/]/.test(trimmed)) {
          uri = vscode.Uri.file(trimmed);
        } else {
          uri = resolveWorkspaceUri(trimmed);
        }
        if (this.manualFiles.some((f) => f.id === uri.toString())) continue;
        const info = await readUriAsAttachment(uri);
        if (info) {
          this.manualFiles.push(info);
          attachedCount++;
        } else {
          failed.push(`${trimmed} (unreadable or directory)`);
        }
      } catch (err) {
        logWarn('AttachUri', `Failed attaching dropped URI ${raw}`, err);
        failed.push(`${raw} (${err instanceof Error ? err.message : String(err)})`);
      }
    }
    this.emitAttachments();
    this.emitContextUsage();
    if (attachedCount > 0) {
      this.post({ type: 'info', message: `Attached ${attachedCount} file(s) to context.` });
    } else if (failed.length > 0) {
      failLoudly('AttachUri', 'Could not attach dropped file(s)', new Error(failed.join('; ')), {
        postToWebview: (m) => this.post(m),
      });
    }
  }

  private handleAttachDroppedContent(name: string, content: string): void {
    if (!content) return;
    const id = `dropped:${name}:${content.length}`;
    if (this.manualFiles.some((f) => f.id === id)) return;
    const clipped = content.slice(0, 20000);
    this.manualFiles.push({
      id,
      filePath: name,
      languageId: name.split('.').pop() || 'text',
      content: clipped,
      estimatedTokens: estimateTextTokens(clipped),
    });
    this.emitAttachments();
    this.emitContextUsage();
    this.post({ type: 'info', message: `Attached ${name} to context.` });
  }

  private async handlePickFiles(): Promise<void> {
    const uris = await vscode.workspace.findFiles(
      '**/*',
      '**/{node_modules,.git,dist,__pycache__,.venv}/**',
      300
    );
    if (uris.length === 0) return;

    const items = uris
      .map((u) => ({
        label: vscode.workspace.asRelativePath(u, false),
        uri: u,
      }))
      .sort((a, b) => a.label.localeCompare(b.label));

    const picked = await vscode.window.showQuickPick(items, {
      canPickMany: true,
      placeHolder: 'Select files to attach to Studio Companion context',
    });
    if (!picked || picked.length === 0) return;

    for (const item of picked) {
      if (this.manualFiles.some((f) => f.id === item.uri.toString())) continue;
      const info = await readUriAsAttachment(item.uri);
      if (info) this.manualFiles.push(info);
    }
    this.emitAttachments();
    this.emitContextUsage();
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
        this.currentMethodology
      );

      const doneMsg = summary.stoppedEarly
        ? `Express paused (${summary.completed}/${summary.total} tasks completed).`
        : `Express complete (${summary.completed}/${summary.total} tasks finished).`;
      this.post({ type: 'agentStatus', status: 'Summarizing completed work...', phase: 'SUMMARY' });
      const touchedFiles = Array.from(this.pendingChangedFiles.keys());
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
      this.manualFiles = [];
      this.attachedImages = [];
      this.resetActiveSessionView();
      await clearSessionScratchFiles();
      this.emitAttachments();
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

    this.syncActiveFile();
    const contextBlocks: string[] = [];
    if (this.includeActiveFile && this.activeFile) {
      contextBlocks.push(
        `Active open file (${this.activeFile.filePath}):\n\`\`\`${this.activeFile.languageId}\n${this.activeFile.content}\n\`\`\``
      );
    }
    for (const file of this.manualFiles) {
      if (this.includeActiveFile && this.activeFile?.filePath === file.filePath) continue;
      contextBlocks.push(
        `Attached file (${file.filePath}):\n\`\`\`${file.languageId}\n${file.content}\n\`\`\``
      );
    }
    if (attachment) {
      contextBlocks.push(
        `Selected code (${attachment.filePath}:${attachment.startLine}-${attachment.endLine}):\n\`\`\`${attachment.languageId}\n${attachment.text}\n\`\`\``
      );
    }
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
              modelId,
              this.getActiveContextLength(),
              text,
              attachedContext,
              this.abortController.signal,
              (s, phase) => this.post({ type: 'agentStatus', status: s, phase }),
              this.currentMethodology,
              discoveryContext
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
    const userText = combinedContext ? `${text}\n\n${combinedContext}` : text;
    const turnImages = [...this.attachedImages];
    if (turnImages.length > 0) {
      const parts: ChatContentPart[] = [
        { type: 'text', text: userText },
        ...turnImages.map((img) => ({
          type: 'image_url' as const,
          image_url: { url: img.dataUrl },
        })),
      ];
      this.history.push({ role: 'user', content: parts });
      this.attachedImages = [];
      this.emitAttachments();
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
        modelId,
        mode,
        this.history,
        this.abortController.signal,
        {
          onStatus: (status) => this.post({ type: 'agentStatus', status, phase: mode.toUpperCase() }),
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

  private post(message: unknown): void {
    this.view?.webview.postMessage(message);
  }

  private getHtml(webview: vscode.Webview): string {
    const scriptUri = webview.asWebviewUri(vscode.Uri.joinPath(this.extensionUri, 'dist', 'webview.js'));
    const styleUri = webview.asWebviewUri(vscode.Uri.joinPath(this.extensionUri, 'dist', 'styles.css'));
    const nonce = getNonce();

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${webview.cspSource}; script-src 'nonce-${nonce}';" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <link href="${styleUri}" rel="stylesheet" />
  <title>Studio Companion</title>
</head>
<body>
  <div id="dropOverlay" class="drop-overlay hidden">
    <div class="drop-box">
      <div class="drop-icon">+</div>
      <div class="drop-title">Drop files to attach</div>
      <div class="drop-sub">Files will be added to your prompt context</div>
    </div>
  </div>

  <header class="toolbar">
    <div class="model-row">
      <span id="statusDot" class="dot unloaded" title="Model status"></span>
      <select id="modelSelect" title="Select LM Studio model">
        <option value="">Loading models...</option>
      </select>
      <button id="loadBtn" class="btn secondary mini" title="Load or unload model">Load</button>
      <button id="refreshBtn" class="btn icon" title="Refresh models" aria-label="Refresh models">
        <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M13.5 2v4h-4l1.5-1.5A4.5 4.5 0 1 0 12.4 9h1.5a6 6 0 1 1-1.9-5.5L13.5 2z"/></svg>
      </button>
      <button id="sessionsBtn" class="btn icon" title="Past sessions (.studio_companion/sessions)" aria-label="Past sessions">
        <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M8 1.5a6.5 6.5 0 1 0 6.5 6.5A6.51 6.51 0 0 0 8 1.5zm0 11.7A5.2 5.2 0 1 1 13.2 8 5.21 5.21 0 0 1 8 13.2zm.65-8.45H7.35v3.9l3.38 2.03.67-1.1-2.75-1.63V4.75z"/></svg>
      </button>
      <button id="clearChatBtn" class="btn icon" title="New chat" aria-label="New chat">
        <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M7 2v5H2v2h5v5h2V9h5V7H9V2H7z"/></svg>
      </button>
    </div>
    <div id="expressProgressBar" class="express-progress-bar hidden">
      <div class="epb-top">
        <span id="epbLabel">Task 1/1</span>
        <span id="epbAttempt" class="epb-attempt">Attempt 1/3</span>
      </div>
      <div class="epb-track"><div id="epbFill" class="epb-fill"></div></div>
    </div>
  </header>

  <main id="chatLog" class="chat-log">
    <div class="empty-state">
      <div class="empty-title">Studio Companion</div>
      <div class="empty-sub">Ask about your open file, drag &amp; drop files anywhere here, or switch to <strong>Express</strong> for planned autonomous coding.</div>
    </div>
  </main>

  <div id="liveStatus" class="live-status hidden">
    <span class="pulse-dot"></span>
    <span id="livePhase" class="live-phase">WORKING</span>
    <span id="liveStatusText" class="live-status-text">Working...</span>
    <span id="liveTimer" class="live-timer">0.0s</span>
  </div>

  <div id="changedFilesTray" class="changed-files-tray hidden"></div>

  <footer id="composer" class="composer">
    <div id="planEditBanner" class="plan-edit-banner hidden">
      <span>Editing Express Plan — describe what to add or change</span>
      <button id="cancelPlanEditBtn" class="btn ghost mini">Cancel</button>
    </div>
    <div id="atMenu" class="at-menu hidden"></div>
    <div class="composer-card">
      <div id="chipsRow" class="chips-row"></div>
      <textarea id="promptInput" rows="2" placeholder="Ask anything, @file to attach, Shift+drag from Explorer, or /compact..."></textarea>
      <div class="composer-bottom">
        <div class="left-actions">
          <select id="modeSelect" class="mode-select" title="Execution mode">
            <option value="readonly">Ask</option>
            <option value="manual" selected>Agent</option>
            <option value="auto">Auto</option>
            <option value="express">Express</option>
          </select>
          <select id="methodologySelect" class="mode-select methodology-select" title="Development methodology (Standard, TDD, BDD, DDD, HDD)">
            <option value="standard" selected>Std</option>
            <option value="tdd">TDD</option>
            <option value="bdd">BDD</option>
            <option value="ddd">DDD</option>
            <option value="hdd">HDD</option>
          </select>
          <button id="pickFilesBtn" class="btn ghost mini" title="Add workspace files">+ Files</button>
          <button id="attachBtn" class="btn ghost mini" title="Attach current selection">+ Sel</button>
        </div>
        <div class="right-actions">
          <button id="contextMeterBtn" class="context-pill" title="Click for token breakdown &amp; compaction">
            <span class="meter-ring"><span id="meterFill" class="meter-fill"></span></span>
            <span id="meterLabel">--</span>
          </button>
          <button id="micBtn" class="btn icon mic-btn" title="Voice input (record &amp; transcribe)" aria-label="Voice input">
            <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M8 1a2.5 2.5 0 0 0-2.5 2.5v4a2.5 2.5 0 0 0 5 0v-4A2.5 2.5 0 0 0 8 1zm-4 6.5a.5.5 0 0 0-1 0A5 5 0 0 0 7.5 12.47V14.5H5.5a.5.5 0 0 0 0 1h5a.5.5 0 0 0 0-1H8.5v-2.03A5 5 0 0 0 13 7.5a.5.5 0 0 0-1 0 4 4 0 0 1-8 0z"/></svg>
          </button>
          <button id="sendBtn" class="btn primary send-btn" title="Send message">
            <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M1.5 1.5l13 6.5-13 6.5 2-5.5 6-1-6-1-2-5.5z"/></svg>
          </button>
        </div>
      </div>
    </div>
    <div id="contextPopover" class="context-popover hidden">
      <div id="contextBreakdown" class="context-breakdown"></div>
      <div class="context-popover-actions">
        <button id="editContextLimitBtn" class="btn ghost mini" title="Open .studio_companion/config/context_config.json">Edit Limit</button>
        <button id="compactNowBtn" class="btn secondary mini">Compact Now</button>
      </div>
    </div>
  </footer>

  <script nonce="${nonce}" src="${scriptUri}"></script>
</body>
</html>`;
  }
}

function getNonce(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let out = '';
  for (let i = 0; i < 32; i++) {
    out += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return out;
}
