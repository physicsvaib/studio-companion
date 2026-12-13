import * as vscode from 'vscode';
import { ChatSession, deleteSession, deleteSessions, listSessions } from '../../infra/storage/sessions';

export interface SessionPickerHost {
  currentSessionId: string | null;
  persistCurrentSession(): Promise<void>;
  resetActiveSessionView(): void;
  onSelectSession(session: ChatSession): void;
}

export async function showSessionsQuickPick(host: SessionPickerHost): Promise<void> {
  await host.persistCurrentSession();

  type SessionPickItem = vscode.QuickPickItem & {
    kindAction?: 'deleteAllOlder' | 'deleteMulti';
    session?: ChatSession;
  };

  const buildItems = (sessions: ChatSession[]): SessionPickItem[] => {
    const items: SessionPickItem[] = [];
    const olderCount = sessions.filter((s) => s.id !== host.currentSessionId).length;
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
      const isCurrent = s.id === host.currentSessionId;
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
    vscode.window.showInformationMessage('No saved sessions in .studio_companion/scratch_pad/sessions/ yet.');
    return;
  }

  const qp = vscode.window.createQuickPick<SessionPickItem>();
  qp.title = 'Studio Companion Sessions (.studio_companion/scratch_pad/sessions/)';
  qp.placeholder = 'Select a session to switch, or click the trash icon to delete';
  qp.items = buildItems(sessions);

  qp.onDidTriggerItemButton(async (ev) => {
    const target = ev.item.session;
    if (!target) return;
    const ok = await deleteSession(target.id);
    if (ok) {
      if (target.id === host.currentSessionId) {
        host.resetActiveSessionView();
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
      const olderIds = sessions.filter((s) => s.id !== host.currentSessionId).map((s) => s.id);
      if (olderIds.length === 0) return;
      qp.hide();
      const confirm = await vscode.window.showWarningMessage(
        `Delete ${olderIds.length} older session(s) from .studio_companion/scratch_pad/sessions/?`,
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
      return;
    }

    if (!picked.session) return;
    qp.hide();
    host.onSelectSession(picked.session);
  });

  qp.onDidHide(() => qp.dispose());
  qp.show();
}
