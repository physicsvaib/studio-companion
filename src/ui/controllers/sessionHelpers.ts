import { AgentMode, ChatMessage, MethodologyMode } from '../../infra/llm/types';
import { snapshotSessionScratchFiles } from '../../infra/storage/scratchpad';
import { ChatSession, UiMessageRecord, createSessionId, generateSessionTitle } from '../../infra/storage/sessions';
import { FileSnapshot, revertSnapshots } from '../../tools/tools';
import { ChangedFileRecord, ChangedFilesManager } from '../workspace/changedFiles';

export function mapRestoredPendingChanges(pendingChanges: ChatSession['pendingChanges']): ChangedFileRecord[] {
  return (pendingChanges || [])
    .filter((ch) => ch && typeof ch.filePath === 'string')
    .map((ch) => ({
      filePath: ch.filePath,
      existed: Boolean(ch.existed),
      previousContent: typeof ch.previousContent === 'string' ? ch.previousContent : '',
      added: Number(ch.added || 0),
      removed: Number(ch.removed || 0),
      status: ch.status === 'kept' ? 'kept' : 'pending',
    }));
}

export function trimBoundedMap<K, V>(map: Map<K, V>, maxEntries = 20): void {
  while (map.size > maxEntries) {
    const firstKey = map.keys().next().value;
    if (firstKey === undefined) break;
    map.delete(firstKey);
  }
}

export async function buildChatSessionRecord(opts: {
  sessionId: string | null;
  createdAt: number;
  mode: AgentMode;
  methodology: MethodologyMode;
  selectedModelId: string;
  history: ChatMessage[];
  uiMessages: UiMessageRecord[];
  lastPromptTokens: number | null;
  pendingChanges: ChangedFileRecord[];
}): Promise<ChatSession> {
  const id = opts.sessionId || createSessionId(opts.createdAt);
  return {
    id,
    title: generateSessionTitle(opts.uiMessages, opts.history),
    createdAt: opts.createdAt,
    updatedAt: Date.now(),
    mode: opts.mode,
    methodology: opts.methodology,
    selectedModelId: opts.selectedModelId,
    history: opts.history,
    uiMessages: opts.uiMessages,
    lastPromptTokens: opts.lastPromptTokens,
    pendingChanges: opts.pendingChanges,
    scratchPad: await snapshotSessionScratchFiles(),
  };
}

export async function revertTurnSnapshots(
  snapshotHistory: Map<string, FileSnapshot[]>,
  changedFiles: ChangedFilesManager,
  turnId: string
): Promise<number> {
  const snaps = snapshotHistory.get(turnId) || [];
  const count = snaps.length ? await revertSnapshots(snaps) : 0;
  snapshotHistory.delete(turnId);
  for (const s of snaps) changedFiles.deleteBySnapshots([s]);
  return count;
}
