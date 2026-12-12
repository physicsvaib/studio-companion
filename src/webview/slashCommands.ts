import * as vscode from 'vscode';
import { listPersonas } from '../agent/personas';
import { ensureRulesetFile } from '../agent/ruleset';
import { appendWorkLog, clearSessionScratchFiles } from '../agent/scratchpad';
import { normalizeThemeName, writeThemeSelection } from '../agent/themeConfig';
import { commitSelfChangesAndPush } from '../agent/gitSelfChanges';

export interface SlashCommandHost {
  selectedModelId: string;
  stickyPersonaId: string | null;
  getTouchedFiles(): string[];
  clearTouchedFiles(): void;
  clearAttachments(): void;
  resetActiveSessionView(): void;
  emitAttachments(): void;
  emitContextUsage(): void;
  runCompaction(focus: string): Promise<void>;
  runProjectRead(): Promise<void>;
  exportChatMarkdown(): Promise<void>;
  persistCurrentSession(): Promise<void>;
  post(message: unknown): void;
  notifyInfo(message: string): void;
}

export async function tryHandleSlashCommand(
  host: SlashCommandHost,
  text: string
): Promise<boolean> {
  const trimmedCmd = text.trim().toLowerCase();

  if (trimmedCmd === '/clear' || trimmedCmd.startsWith('/clear ')) {
    host.stickyPersonaId = null;
    host.clearAttachments();
    host.resetActiveSessionView();
    await clearSessionScratchFiles();
    host.emitAttachments();
    host.emitContextUsage();
    void appendWorkLog({
      phase: 'SYSTEM',
      action: 'Cleared chat, attachments, and scratchpad context.',
      detail: 'Files: none · Outcome: Fresh session started',
    });
    host.post({ type: 'info', message: 'Cleared chat history, attached files, and scratchpad context.' });
    return true;
  }

  if (trimmedCmd.startsWith('/compact')) {
    const focus = text.trim().slice('/compact'.length).trim();
    await host.runCompaction(focus);
    return true;
  }

  if (trimmedCmd === '/project_read' || trimmedCmd.startsWith('/project_read ')) {
    await host.runProjectRead();
    return true;
  }

  if (trimmedCmd.startsWith('/theme')) {
    const arg = text.trim().slice('/theme'.length).trim();
    const cfg = await writeThemeSelection(normalizeThemeName(arg));
    host.post({
      type: 'themeChanged',
      theme: cfg.theme,
      fontFamily: cfg.fontFamily,
      overrides: cfg.overrides,
    });
    host.post({ type: 'info', message: `Switched panel theme to "${cfg.theme}".` });
    return true;
  }

  if (trimmedCmd.startsWith('/persona')) {
    const arg = text.trim().slice('/persona'.length).trim().replace(/^#/, '');
    if (!arg || arg.toLowerCase() === 'off' || arg.toLowerCase() === 'none') {
      host.stickyPersonaId = null;
      host.post({ type: 'info', message: 'Cleared sticky persona.' });
      return true;
    }
    const all = await listPersonas();
    const match = all.find((x) => x.id.toLowerCase() === arg.toLowerCase());
    if (!match) {
      host.post({
        type: 'error',
        message: `Persona "${arg}" not found in .studio_companion/personas/.`,
      });
      return true;
    }
    host.stickyPersonaId = match.id;
    host.post({
      type: 'info',
      message: `Pinned sticky persona: #${match.id} (${match.name}). Use /persona off to clear.`,
    });
    return true;
  }

  if (trimmedCmd === '/ruleset') {
    const uri = await ensureRulesetFile();
    if (uri) {
      const doc = await vscode.workspace.openTextDocument(uri);
      await vscode.window.showTextDocument(doc, { preview: false });
    }
    return true;
  }

  if (trimmedCmd === '/export') {
    await host.exportChatMarkdown();
    return true;
  }

  if (trimmedCmd === '/push' || trimmedCmd.startsWith('/push ')) {
    const commitMsg = text.trim().slice('/push'.length).trim();
    const touched = host.getTouchedFiles();
    try {
      host.post({ type: 'agentStatus', status: 'Committing self-made changes & pushing...', phase: 'GIT' });
      const res = await commitSelfChangesAndPush(touched, commitMsg || undefined);
      const summary =
        res.committedFiles.length > 0
          ? `Committed ${res.committedFiles.length} file(s) and pushed ${res.pushedBranch}.`
          : `Pushed ${res.pushedBranch} to origin.`;
      void appendWorkLog({
        phase: 'GIT',
        action: summary,
        detail: `Files: ${res.committedFiles.join(', ') || 'none'} · Branch: ${res.pushedBranch}`,
      });
      host.post({ type: 'info', message: summary });
      host.notifyInfo(`Studio Companion: ${summary}`);
      await host.persistCurrentSession();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      host.post({ type: 'error', message: `Push failed: ${msg}` });
    } finally {
      host.post({ type: 'agentStatus', status: '', phase: '' });
    }
    return true;
  }

  return false;
}
