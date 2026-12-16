import * as vscode from 'vscode';
import { AgentMode, ChatMessage, MethodologyMode } from '../../infra/llm/types';
import { DiffContentProvider } from '../../tools/diffProvider';
import { clearLastEdited, snapshotSessionScratchFiles } from '../../infra/storage/scratchpad';
import { ChatSession, UiMessageRecord, createSessionId, generateSessionTitle, saveSession } from '../../infra/storage/sessions';
import { FileSnapshot, revertSnapshots } from '../../tools/tools';
import { ChangedFilesManager } from '../workspace/changedFiles';
import { showSessionsQuickPick } from '../workspace/sessionPicker';

export class SessionController {
  public history: ChatMessage[] = [];
  public uiMessages: UiMessageRecord[] = [];
  public currentSessionId: string | null = null;
  public currentSessionCreatedAt: number = Date.now();
  public sessionRestored = false;
  public lastPromptTokens: number | null = null;
  public snapshotHistory = new Map<string, FileSnapshot[]>();
  private turnCheckpoints = new Map<string, { historyIdx: number; uiIdx: number }>();
  public readonly changedFiles = new ChangedFilesManager();

  constructor(
    private readonly diffProvider: DiffContentProvider,
    private readonly post: (msg: unknown) => void
  ) {}

  public applyLoadedSession(
    session: ChatSession,
    onMeta: (mode: AgentMode, methodology: MethodologyMode, modelId?: string) => void
  ): void {
    this.currentSessionId = session.id;
    this.currentSessionCreatedAt = session.createdAt;
    onMeta(session.mode || 'manual', session.methodology || 'standard', session.selectedModelId);
    this.history = session.history || [];
    this.uiMessages = session.uiMessages || [];
    this.lastPromptTokens = session.lastPromptTokens ?? null;
    this.snapshotHistory.clear();
    this.turnCheckpoints.clear();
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

  public async persistCurrentSession(opts: {
    mode: AgentMode;
    methodology: MethodologyMode;
    selectedModelId: string;
  }): Promise<void> {
    if (this.uiMessages.length === 0 && this.history.length === 0) return;
    if (!this.currentSessionId) {
      this.currentSessionId = createSessionId(this.currentSessionCreatedAt);
    }
    await saveSession({
      id: this.currentSessionId,
      title: generateSessionTitle(this.uiMessages, this.history),
      createdAt: this.currentSessionCreatedAt,
      updatedAt: Date.now(),
      mode: opts.mode,
      methodology: opts.methodology,
      selectedModelId: opts.selectedModelId,
      history: this.history,
      uiMessages: this.uiMessages,
      lastPromptTokens: this.lastPromptTokens,
      pendingChanges: this.changedFiles.getAll(),
      scratchPad: await snapshotSessionScratchFiles(),
    });
  }

  public resetActiveSessionView(opts: {
    mode: AgentMode;
    methodology: MethodologyMode;
    emitUsage: () => void;
  }): void {
    this.currentSessionId = null;
    this.currentSessionCreatedAt = Date.now();
    this.history = [];
    this.uiMessages = [];
    this.lastPromptTokens = null;
    this.snapshotHistory.clear();
    this.turnCheckpoints.clear();
    this.changedFiles.clear();
    void clearLastEdited();
    this.post({
      type: 'restoreSession',
      session: {
        id: null,
        title: 'New Chat',
        mode: opts.mode,
        methodology: opts.methodology,
        uiMessages: [],
      },
    });
    this.emitChangedFiles(opts.mode);
    opts.emitUsage();
  }

  public emitChangedFiles(mode: AgentMode): void {
    this.post({
      type: 'changedFilesUpdated',
      files: this.changedFiles.toWebviewPayload(),
      isExpress: mode === 'express',
    });
  }

  public async recordSnapshots(turnId: string, snapshots: FileSnapshot[], mode: AgentMode): Promise<void> {
    this.snapshotHistory.set(turnId, snapshots);
    while (this.snapshotHistory.size > 20) { const k = this.snapshotHistory.keys().next().value; if (!k) break; this.snapshotHistory.delete(k); }
    await this.changedFiles.recordSnapshots(snapshots, mode === 'express' ? 'Express' : mode === 'probe' ? 'Probe' : 'Agent');
    this.emitChangedFiles(mode);
  }

  public async diffChangedFile(filePath: string, openFallback: (p: string) => Promise<void>): Promise<void> {
    try {
      const opened = await this.changedFiles.openDiff(this.diffProvider, filePath);
      if (!opened) await openFallback(filePath);
    } catch (err) {
      vscode.window.showErrorMessage(`Could not open diff for ${filePath}: ${err}`);
    }
  }

  public markCheckpoint(turnId: string): void {
    this.turnCheckpoints.set(turnId, { historyIdx: this.history.length, uiIdx: this.uiMessages.length });
    while (this.turnCheckpoints.size > 20) { const k = this.turnCheckpoints.keys().next().value; if (!k) break; this.turnCheckpoints.delete(k); }
  }

  public async revertTurn(turnId: string, mode: AgentMode, methodology: MethodologyMode = 'standard'): Promise<void> {
    const snaps = this.snapshotHistory.get(turnId) || [];
    const count = snaps.length ? await revertSnapshots(snaps) : 0;
    this.snapshotHistory.delete(turnId);
    for (const s of snaps) this.changedFiles.deleteBySnapshots([s]);
    const cp = this.turnCheckpoints.get(turnId);
    if (cp) {
      this.history = this.history.slice(0, cp.historyIdx);
      this.uiMessages = this.uiMessages.slice(0, cp.uiIdx);
      this.lastPromptTokens = null;
      this.turnCheckpoints.delete(turnId);
      this.post({ type: 'restoreSession', session: { id: this.currentSessionId, title: 'Chat', mode, methodology, uiMessages: this.uiMessages } });
    }
    this.emitChangedFiles(mode);
    this.post({ type: 'info', message: `Checkpoint restored: reverted ${count} file(s)${cp ? ' and rewound chat' : ''}.` });
  }

  public async showSessions(opts: {
    persist: () => Promise<void>;
    reset: () => void;
    onSelect: (session: ChatSession) => void;
  }): Promise<void> {
    await showSessionsQuickPick({
      currentSessionId: this.currentSessionId,
      persistCurrentSession: opts.persist,
      resetActiveSessionView: opts.reset,
      onSelectSession: opts.onSelect,
    });
  }
}
