import * as fs from 'fs';
import * as path from 'path';
import { ChatMessage, getMessageTextContent } from '../llm/types';
import { logWarn } from '../../core/logging/logger';
import { ChatSession, PendingChangeRecord, UiMessageRecord } from './sessionTypes';
import { getSessionsDirPath, listSessionIdsByMtime, loadSession, saveSession } from './sessionStore';

export type { ChatSession, PendingChangeRecord, UiMessageRecord };
export { loadSession, saveSession };

export const SESSIONS_REL = ['.studio_companion', 'scratch_pad', 'sessions'];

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
  const dir = getSessionsDirPath();
  if (!dir) return false;
  try {
    await fs.promises.unlink(path.join(dir, `${sessionId}.json`));
    return true;
  } catch (err) {
    logWarn('Sessions', `Failed deleting session ${sessionId}`, err);
    return false;
  }
}

export async function deleteSessions(sessionIds: string[]): Promise<number> {
  let deleted = 0;
  for (const id of sessionIds) if (await deleteSession(id)) deleted++;
  return deleted;
}
