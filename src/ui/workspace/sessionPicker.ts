import * as vscode from 'vscode';
import { deleteSession, listSessions } from '../../infra/storage/sessions';
import {
  SessionPickItem,
  SessionPickerHost,
  buildSessionPickItems,
  deleteAllOlderSessions,
  deleteSelectedSessions,
} from './sessionPickerActions';

export { SessionPickerHost } from './sessionPickerActions';

export async function showSessionsQuickPick(host: SessionPickerHost): Promise<void> {
  await host.persistCurrentSession();
  let sessions = await listSessions();
  if (sessions.length === 0) {
    vscode.window.showInformationMessage('No saved sessions in .studio_companion/scratch_pad/sessions/ yet.');
    return;
  }

  const qp = vscode.window.createQuickPick<SessionPickItem>();
  qp.title = 'Studio Companion Sessions (.studio_companion/scratch_pad/sessions/)';
  qp.placeholder = 'Select a session to switch, or click the trash icon to delete';
  qp.items = buildSessionPickItems(sessions, host.currentSessionId);

  qp.onDidTriggerItemButton(async (ev) => {
    const target = ev.item.session;
    if (!target) return;
    if (!(await deleteSession(target.id))) return;
    if (target.id === host.currentSessionId) host.resetActiveSessionView();
    sessions = await listSessions();
    if (sessions.length === 0) {
      qp.hide();
      vscode.window.showInformationMessage('All saved sessions deleted.');
      return;
    }
    qp.items = buildSessionPickItems(sessions, host.currentSessionId);
  });

  qp.onDidAccept(async () => {
    const picked = qp.selectedItems[0];
    if (!picked) return;
    if (picked.kindAction === 'deleteAllOlder') {
      qp.hide();
      await deleteAllOlderSessions(sessions, host.currentSessionId);
      return;
    }
    if (picked.kindAction === 'deleteMulti') {
      qp.hide();
      await deleteSelectedSessions(sessions, host);
      return;
    }
    if (!picked.session) return;
    qp.hide();
    host.onSelectSession(picked.session);
  });

  qp.onDidHide(() => qp.dispose());
  qp.show();
}
