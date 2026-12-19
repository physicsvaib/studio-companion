import * as fs from 'fs';
import * as path from 'path';
import { getActiveWorkspaceRootPath } from './workspaceRoot';
import { logWarn } from '../../core/logging/logger';
import {
  ChatSession,
  compactSessionForStorage,
  normalizeLoadedSession,
} from './sessionTypes';
import { SESSIONS_REL } from './sessions';

export function getSessionsDirPath(): string | null {
  const root = getActiveWorkspaceRootPath();
  return root ? path.join(root, ...SESSIONS_REL) : null;
}

export async function saveSession(session: ChatSession): Promise<void> {
  const dir = getSessionsDirPath();
  if (!dir) return;
  try {
    await fs.promises.mkdir(dir, { recursive: true });
    const filePath = path.join(dir, `${session.id}.json`);
    await fs.promises.writeFile(filePath, JSON.stringify(compactSessionForStorage(session)), 'utf8');
  } catch (err) {
    logWarn('Sessions', `Failed saving session ${session.id}`, err);
  }
}

export async function loadSession(sessionId: string): Promise<ChatSession | null> {
  const dir = getSessionsDirPath();
  if (!dir) return null;
  try {
    const raw = await fs.promises.readFile(path.join(dir, `${sessionId}.json`), 'utf8');
    return normalizeLoadedSession(JSON.parse(raw) as Partial<ChatSession>);
  } catch (err) {
    logWarn('Sessions', `Failed loading session ${sessionId}`, err);
    return null;
  }
}

export async function listSessionIdsByMtime(limit = 25): Promise<string[]> {
  const dir = getSessionsDirPath();
  if (!dir) return [];
  try {
    const entries = await fs.promises.readdir(dir, { withFileTypes: true });
    const stats: Array<{ id: string; mtime: number }> = [];
    for (const ent of entries) {
      if (!ent.isFile() || !ent.name.startsWith('session_') || !ent.name.endsWith('.json')) continue;
      try {
        const st = await fs.promises.stat(path.join(dir, ent.name));
        stats.push({ id: ent.name.slice(0, -'.json'.length), mtime: st.mtimeMs });
      } catch (err) {
        logWarn('Sessions', `Skipping unreadable session ${ent.name}`, err);
      }
    }
    stats.sort((a, b) => b.mtime - a.mtime);
    return stats.slice(0, limit).map((x) => x.id);
  } catch {
    return [];
  }
}
