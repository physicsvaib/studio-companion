import * as vscode from 'vscode';
import { getActiveWorkspaceRootUri } from './workspaceRoot';
import { AgentMode, ChatMessage, MethodologyMode, getMessageTextContent } from '../llm/types';
import { CompactionResult } from '../../engine/context/compactor';
import { DiffSummary } from '../../tools/tools';
import { logWarn } from '../../core/logging/logger';

export interface UiMessageRecord {
  type: 'user' | 'assistant' | 'error' | 'info' | 'think' | 'tool' | 'compacted';
  text?: string;
  callId?: string;
  toolName?: string;
  toolArgs?: string;
  toolResult?: string;
  diff?: DiffSummary;
  compactResult?: CompactionResult;
}

export interface PendingChangeRecord {
  filePath: string;
  existed: boolean;
  previousContent: string;
  added: number;
  removed: number;
  status: 'pending' | 'kept';
}

export interface ChatSession {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  mode: AgentMode;
  methodology?: MethodologyMode;
  selectedModelId: string;
  history: ChatMessage[];
  uiMessages: UiMessageRecord[];
  lastPromptTokens: number | null;
  pendingChanges?: PendingChangeRecord[];
  scratchPad?: Record<string, string>;
}

const SESSIONS_REL = ['.studio_companion', 'scratch_pad', 'sessions'];

function getSessionsDirUri(): vscode.Uri | null {
  const root = getActiveWorkspaceRootUri();
  if (!root) return null;
  return vscode.Uri.joinPath(root, ...SESSIONS_REL);
}

export function generateSessionTitle(uiMessages: UiMessageRecord[], history: ChatMessage[]): string {
  const firstUiUser = uiMessages.find((m) => m.type === 'user' && m.text?.trim());
  const firstHistUser = history.find((m) => m.role === 'user' && getMessageTextContent(m.content).trim());
  const raw = (firstUiUser?.text || (firstHistUser ? getMessageTextContent(firstHistUser.content) : '') || 'New Chat')
    .replace(/\s+/g, ' ')
    .trim();
  if (!raw) return 'New Chat';
  return raw.length > 52 ? raw.slice(0, 49) + '...' : raw;
}

export function createSessionId(timestamp = Date.now()): string {
  return `session_${timestamp}`;
}

export async function saveSession(session: ChatSession): Promise<void> {
  const dir = getSessionsDirUri();
  if (!dir) return;

  try {
    await vscode.workspace.fs.createDirectory(dir);
    const fileUri = vscode.Uri.joinPath(dir, `${session.id}.json`);
    const compactSession: ChatSession = {
      ...session,
      history: session.history.slice(-80).map((m) => Array.isArray(m.content)
        ? { ...m, content: m.content.map((p) => p.type === 'image_url' ? { type: 'text' as const, text: '[Image omitted from saved session]' } : p) }
        : typeof m.content === 'string' && m.content.length > 16000 ? { ...m, content: m.content.slice(0, 16000) + '\n...[trimmed]' } : m),
      uiMessages: session.uiMessages.slice(-120).map((u) => ({
        ...u,
        text: u.text && u.text.length > 6000 ? u.text.slice(0, 6000) + '\n...[trimmed]' : u.text,
        toolArgs: u.toolArgs && u.toolArgs.length > 2000 ? u.toolArgs.slice(0, 2000) + '...' : u.toolArgs,
        toolResult: u.toolResult && u.toolResult.length > 4000 ? u.toolResult.slice(0, 4000) + '\n...[trimmed]' : u.toolResult,
      })),
      pendingChanges: (session.pendingChanges || []).map((c) => c.status === 'kept' ? { ...c, previousContent: '' } : { ...c, previousContent: c.previousContent.slice(0, 65536) }),
    };
    const payload = JSON.stringify(compactSession);
    await vscode.workspace.fs.writeFile(fileUri, Buffer.from(payload, 'utf8'));
  } catch (err) {
    logWarn('Sessions', `Failed saving session ${session.id}`, err);
  }
}

export async function loadSession(sessionId: string): Promise<ChatSession | null> {
  const dir = getSessionsDirUri();
  if (!dir) return null;

  try {
    const fileUri = vscode.Uri.joinPath(dir, `${sessionId}.json`);
    const bytes = await vscode.workspace.fs.readFile(fileUri);
    const parsed = JSON.parse(Buffer.from(bytes).toString('utf8')) as Partial<ChatSession>;
    if (!parsed || typeof parsed.id !== 'string') return null;

    return {
      id: parsed.id,
      title: typeof parsed.title === 'string' && parsed.title ? parsed.title : 'Untitled Chat',
      createdAt: typeof parsed.createdAt === 'number' ? parsed.createdAt : Date.now(),
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
      mode: (parsed.mode as AgentMode) || 'manual',
      methodology: (parsed.methodology as MethodologyMode) || 'standard',
      selectedModelId: typeof parsed.selectedModelId === 'string' ? parsed.selectedModelId : '',
      history: Array.isArray(parsed.history) ? parsed.history : [],
      uiMessages: Array.isArray(parsed.uiMessages) ? parsed.uiMessages : [],
      lastPromptTokens:
        typeof parsed.lastPromptTokens === 'number' ? parsed.lastPromptTokens : null,
      pendingChanges: Array.isArray(parsed.pendingChanges) ? parsed.pendingChanges : [],
    };
  } catch (err) {
    logWarn('Sessions', `Failed loading session ${sessionId}`, err);
    return null;
  }
}

async function listSessionIdsByMtime(limit = 25): Promise<string[]> {
  const dir = getSessionsDirUri();
  if (!dir) return [];
  try {
    const entries = await vscode.workspace.fs.readDirectory(dir);
    const stats: Array<{ id: string; mtime: number }> = [];
    for (const [name, fileType] of entries) {
      if (fileType !== vscode.FileType.File || !name.startsWith('session_') || !name.endsWith('.json')) continue;
      try {
        const st = await vscode.workspace.fs.stat(vscode.Uri.joinPath(dir, name));
        stats.push({ id: name.slice(0, -'.json'.length), mtime: st.mtime });
      } catch { /* ignore */ }
    }
    stats.sort((a, b) => b.mtime - a.mtime);
    return stats.slice(0, limit).map((x) => x.id);
  } catch {
    return [];
  }
}

export async function listSessions(): Promise<ChatSession[]> {
  try {
    const ids = await listSessionIdsByMtime(25);
    const sessions: ChatSession[] = [];
    for (const id of ids) {
      const loaded = await loadSession(id);
      if (loaded) sessions.push(loaded);
    }
    sessions.sort((a, b) => b.updatedAt - a.updatedAt);
    return sessions;
  } catch (err) {
    logWarn('Sessions', 'Failed listing sessions', err);
    return [];
  }
}

export async function loadLatestSession(): Promise<ChatSession | null> {
  const ids = await listSessionIdsByMtime(3);
  for (const id of ids) {
    const loaded = await loadSession(id);
    if (loaded) return loaded;
  }
  return null;
}

export async function deleteSession(sessionId: string): Promise<boolean> {
  const dir = getSessionsDirUri();
  if (!dir) return false;
  try { await vscode.workspace.fs.delete(vscode.Uri.joinPath(dir, `${sessionId}.json`), { useTrash: false }); return true; }
  catch (err) { logWarn('Sessions', `Failed deleting session ${sessionId}`, err); return false; }
}

export async function deleteSessions(sessionIds: string[]): Promise<number> {
  let deleted = 0;
  for (const id of sessionIds) if (await deleteSession(id)) deleted++;
  return deleted;
}
