import * as vscode from 'vscode';
import { AgentMode, ChatMessage, MethodologyMode } from '../../infra/llm/types';
import { DiffContentProvider } from '../../tools/diffProvider';
import { clearLastEdited } from '../../infra/storage/scratchpad';
import { ChatSession, UiMessageRecord, saveSession } from '../../infra/storage/sessions';
import { FileSnapshot } from '../../tools/tools';
import { ChangedFilesManager } from '../workspace/changedFiles';
import { showSessionsQuickPick } from '../workspace/sessionPicker';
import { buildChatSessionRecord, mapRestoredPendingChanges, revertTurnSnapshots, trimBoundedMap } from './sessionHelpers';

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

  constructor(private readonly diffProvider: DiffContentProvider, private readonly post: (msg: unknown) => void) {}

  public applyLoadedSession(session: ChatSession, onMeta: (mode: AgentMode, methodology: MethodologyMode, modelId?: string) => void): void {
    this.currentSessionId = session.id;
    this.currentSessionCreatedAt = session.createdAt;
    onMeta(session.mode || 'manual', session.methodology || 'standard', session.selectedModelId);
    this.history = session.history || [];
    this.uiMessages = session.uiMessages || [];
    this.lastPromptTokens = session.lastPromptTokens ?? null;
    this.snapshotHistory.clear();
    this.turnCheckpoints.clear();
    this.changedFiles.restore(mapRestoredPendingChanges(session.pendingChanges));
  }

  public async persistCurrentSession(opts: { mode: AgentMode; methodology: MethodologyMode; selectedModelId: string }): Promise<void> {
    if (this.uiMessages.length === 0 && this.history.length === 0) return;
    const record = await buildChatSessionRecord({
      sessionId: this.currentSessionId, createdAt: this.currentSessionCreatedAt,
      mode: opts.mode, methodology: opts.methodology, selectedModelId: opts.selectedModelId,
      history: this.history, uiMessages: this.uiMessages, lastPromptTokens: this.lastPromptTokens,
      pendingChanges: this.changedFiles.getAll(),
    });
    this.currentSessionId = record.id;
    await saveSession(record);
  }

  public resetActiveSessionView(opts: { mode: AgentMode; methodology: MethodologyMode; emitUsage: () => void }): void {
    this.currentSessionId = null; this.currentSessionCreatedAt = Date.now();
    this.history = []; this.uiMessages = []; this.lastPromptTokens = null;
    this.snapshotHistory.clear(); this.turnCheckpoints.clear(); this.changedFiles.clear();
    void clearLastEdited();
    this.post({ type: 'restoreSession', session: { id: null, title: 'New Chat', mode: opts.mode, methodology: opts.methodology, uiMessages: [] } });
    this.emitChangedFiles(opts.mode); opts.emitUsage();
  }

  public emitChangedFiles(mode: AgentMode): void {
    this.post({ type: 'changedFilesUpdated', files: this.changedFiles.toWebviewPayload(), isExpress: mode === 'express' });
  }

  public async recordSnapshots(turnId: string, snapshots: FileSnapshot[], mode: AgentMode): Promise<void> {
    this.snapshotHistory.set(turnId, snapshots);
    trimBoundedMap(this.snapshotHistory, 20);
    await this.changedFiles.recordSnapshots(snapshots, mode === 'express' ? 'Express' : mode === 'probe' ? 'Probe' : mode === 'udd' ? 'Peer Programming' : 'Agent');
    this.emitChangedFiles(mode);
  }

  public async diffChangedFile(filePath: string, openFallback: (p: string) => Promise<void>): Promise<void> {
    try {
      if (!(await this.changedFiles.openDiff(this.diffProvider, filePath))) await openFallback(filePath);
    } catch (err) { vscode.window.showErrorMessage(`Could not open diff for ${filePath}: ${err}`); }
  }

  public markCheckpoint(turnId: string): void {
    this.turnCheckpoints.set(turnId, { historyIdx: this.history.length, uiIdx: this.uiMessages.length });
    trimBoundedMap(this.turnCheckpoints, 20);
  }

  public async revertTurn(turnId: string, mode: AgentMode, methodology: MethodologyMode = 'standard'): Promise<void> {
    const count = await revertTurnSnapshots(this.snapshotHistory, this.changedFiles, turnId);
    const cp = this.turnCheckpoints.get(turnId);
    if (cp) {
      this.history = this.history.slice(0, cp.historyIdx); this.uiMessages = this.uiMessages.slice(0, cp.uiIdx);
      this.lastPromptTokens = null; this.turnCheckpoints.delete(turnId);
      this.post({ type: 'restoreSession', session: { id: this.currentSessionId, title: 'Chat', mode, methodology, uiMessages: this.uiMessages } });
    }
    this.emitChangedFiles(mode);
    this.post({ type: 'info', message: `Checkpoint restored: reverted ${count} file(s)${cp ? ' and rewound chat' : ''}.` });
  }

  public async showSessions(opts: { persist: () => Promise<void>; reset: () => void; onSelect: (session: ChatSession) => void }): Promise<void> {
    await showSessionsQuickPick({ currentSessionId: this.currentSessionId, persistCurrentSession: opts.persist, resetActiveSessionView: opts.reset, onSelectSession: opts.onSelect });
  }
}
