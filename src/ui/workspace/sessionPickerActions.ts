import * as vscode from 'vscode';
import { ChatSession, deleteSessions } from '../../infra/storage/sessions';

export interface SessionPickerHost {
  currentSessionId: string | null;
  persistCurrentSession(): Promise<void>;
  resetActiveSessionView(): void;
  onSelectSession(session: ChatSession): void;
}

export type SessionPickItem = vscode.QuickPickItem & {
  kindAction?: 'deleteAllOlder' | 'deleteMulti';
  session?: ChatSession;
};

export function buildSessionPickItems(sessions: ChatSession[], currentSessionId: string | null): SessionPickItem[] {
  const items: SessionPickItem[] = [];
  const olderCount = sessions.filter((s) => s.id !== currentSessionId).length;
  if (olderCount > 0) {
    items.push({ label: `$(trash) Delete All Older Sessions (${olderCount})`, description: 'Keep only the current active session', kindAction: 'deleteAllOlder', alwaysShow: true });
  }
  if (sessions.length > 0) {
    items.push({ label: '$(checklist) Select Sessions to Delete...', description: 'Multi-select sessions to remove', kindAction: 'deleteMulti', alwaysShow: true });
    items.push({ label: 'Saved Sessions', kind: vscode.QuickPickItemKind.Separator });
  }
  for (const s of sessions) {
    const userCount = s.uiMessages.filter((m) => m.type === 'user').length;
    const isCurrent = s.id === currentSessionId;
    items.push({
      label: `${isCurrent ? '$(check) ' : ''}${s.title}`,
      description: `${s.mode} · ${userCount} msg${userCount === 1 ? '' : 's'} · ${new Date(s.updatedAt).toLocaleString()}`,
      detail: s.id,
      session: s,
      buttons: [{ iconPath: new vscode.ThemeIcon('trash'), tooltip: 'Delete this session' }],
    });
  }
  return items;
}

export async function deleteAllOlderSessions(sessions: ChatSession[], currentSessionId: string | null): Promise<void> {
  const olderIds = sessions.filter((s) => s.id !== currentSessionId).map((s) => s.id);
  if (olderIds.length === 0) return;
  const confirm = await vscode.window.showWarningMessage(
    `Delete ${olderIds.length} older session(s) from .studio_companion/scratch_pad/sessions/?`,
    { modal: true },
    'Delete'
  );
  if (confirm !== 'Delete') return;
  const count = await deleteSessions(olderIds);
  vscode.window.showInformationMessage(`Deleted ${count} older session(s).`);
}

export async function deleteSelectedSessions(sessions: ChatSession[], host: SessionPickerHost): Promise<void> {
  const multiItems = sessions.map((s) => ({
    label: `${s.id === host.currentSessionId ? '$(check) ' : ''}${s.title}`,
    description: `${s.mode} · ${new Date(s.updatedAt).toLocaleString()}`,
    detail: s.id,
    picked: s.id !== host.currentSessionId,
    sessionId: s.id,
  }));
  const toDelete = await vscode.window.showQuickPick(multiItems, {
    canPickMany: true,
    placeHolder: 'Select sessions to delete (older sessions pre-selected)',
  });
  if (!toDelete || toDelete.length === 0) return;
  const count = await deleteSessions(toDelete.map((x) => x.sessionId));
  if (host.currentSessionId && toDelete.some((x) => x.sessionId === host.currentSessionId)) {
    host.resetActiveSessionView();
  }
  vscode.window.showInformationMessage(`Deleted ${count} session(s).`);
}
