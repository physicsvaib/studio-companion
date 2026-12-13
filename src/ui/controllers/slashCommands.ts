import * as vscode from 'vscode';
import { AgentMode } from '../../infra/llm/types';
import { listPersonas } from '../../personas/personas';
import { listPipelines } from '../../pipelines/pipelines';
import { ensureRulesetFile } from '../../core/config/ruleset';
import { appendWorkLog, clearSessionScratchFiles } from '../../infra/storage/scratchpad';
import { normalizeThemeName, writeThemeSelection } from '../../core/config/themeConfig';
import { commitSelfChangesAndPush } from '../../tools/gitSelfChanges';
import { extensionRegistry } from '../../extensions/extensionRegistry';
import { defaultMcpManager } from '../../infra/mcp/mcpManager';

export interface SlashCommandHost {
  selectedModelId: string;
  stickyPersonaId: string | null;
  setMode(mode: AgentMode): void;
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

type BuiltinSlashHandler = (host: SlashCommandHost, arg: string) => Promise<void>;

const BUILTIN_COMMANDS = new Map<string, BuiltinSlashHandler>([
  ['clear', async (host) => {
    host.stickyPersonaId = null; host.clearAttachments(); host.resetActiveSessionView();
    await clearSessionScratchFiles(); host.emitAttachments(); host.emitContextUsage();
    void appendWorkLog({ phase: 'SYSTEM', action: 'Cleared chat, attachments, and scratchpad context.', detail: 'Files: none · Outcome: Fresh session started' });
    host.post({ type: 'info', message: 'Cleared chat history, attached files, and scratchpad context.' });
  }],
  ['compact', async (host, arg) => { await host.runCompaction(arg); }],
  ['project_read', async (host) => { await host.runProjectRead(); }],
  ['theme', async (host, arg) => {
    const cfg = await writeThemeSelection(normalizeThemeName(arg));
    host.post({ type: 'themeChanged', theme: cfg.theme, fontFamily: cfg.fontFamily, overrides: cfg.overrides });
    host.post({ type: 'info', message: `Switched panel theme to "${cfg.theme}".` });
  }],
  ['pipeline', async (host, arg) => {
    const all = await listPipelines();
    if (!arg) {
      const list = all.map((p) => `- \`${p.id}\` (${p.stageCount} stages): ${p.description || p.name}`).join('\n');
      host.post({ type: 'info', message: all.length ? `Available pipelines in \`.studio_companion/config/pipelines/\`:\n${list}\n\nUse \`/pipeline <id>\` or pick one in the Mode dropdown.` : 'No pipelines found in .studio_companion/config/pipelines/.' });
      return;
    }
    const match = all.find((p) => p.id.toLowerCase() === arg.toLowerCase());
    if (!match) { host.post({ type: 'error', message: `Pipeline "${arg}" not found in .studio_companion/config/pipelines/.` }); return; }
    host.setMode(`pipeline:${match.id}`);
    host.post({ type: 'info', message: `Switched mode to custom pipeline "${match.name}" (${match.stageCount} stage(s)).` });
  }],
  ['persona', async (host, rawArg) => {
    const arg = rawArg.replace(/^#/, '');
    if (!arg || arg.toLowerCase() === 'off' || arg.toLowerCase() === 'none') {
      host.stickyPersonaId = null; host.post({ type: 'info', message: 'Cleared sticky persona.' }); return;
    }
    const match = (await listPersonas()).find((x) => x.id.toLowerCase() === arg.toLowerCase());
    if (!match) { host.post({ type: 'error', message: `Persona "${arg}" not found in .studio_companion/config/personas/.` }); return; }
    host.stickyPersonaId = match.id;
    host.post({ type: 'info', message: `Pinned sticky persona: #${match.id} (${match.name}). Use /persona off to clear.` });
  }],
  ['mcp', async (host, arg) => {
    const sub = arg.trim().toLowerCase();
    if (sub === 'init') {
      const uri = await defaultMcpManager.ensureConfigFile();
      if (uri) await vscode.window.showTextDocument(await vscode.workspace.openTextDocument(uri), { preview: false });
      return;
    }
    const statuses = sub === 'reload' ? await defaultMcpManager.refreshAll() : defaultMcpManager.listStatus();
    if (statuses.length === 0) {
      host.post({ type: 'info', message: 'No active MCP servers. Run `/mcp init` to create `.studio_companion/config/mcp.json`, then `/mcp reload`.' });
      return;
    }
    const lines = statuses.map((s) => s.connected ? `- **${s.name}** (${s.transport}): ${s.toolCount} tool(s)` : `- **${s.name}** (${s.transport}): failed (${s.error})`);
    host.post({ type: 'info', message: `MCP Servers:\n${lines.join('\n')}` });
  }],
  ['ruleset', async () => {
    const uri = await ensureRulesetFile();
    if (uri) await vscode.window.showTextDocument(await vscode.workspace.openTextDocument(uri), { preview: false });
  }],
  ['export', async (host) => { await host.exportChatMarkdown(); }],
  ['push', async (host, arg) => {
    try {
      host.post({ type: 'agentStatus', status: 'Committing self-made changes & pushing...', phase: 'GIT' });
      const res = await commitSelfChangesAndPush(host.getTouchedFiles(), arg || undefined);
      const summary = res.committedFiles.length > 0 ? `Committed ${res.committedFiles.length} file(s) and pushed ${res.pushedBranch}.` : `Pushed ${res.pushedBranch} to origin.`;
      void appendWorkLog({ phase: 'GIT', action: summary, detail: `Files: ${res.committedFiles.join(', ') || 'none'} · Branch: ${res.pushedBranch}` });
      host.post({ type: 'info', message: summary });
      host.notifyInfo(`Studio Companion: ${summary}`);
      await host.persistCurrentSession();
    } catch (err) {
      host.post({ type: 'error', message: `Push failed: ${err instanceof Error ? err.message : String(err)}` });
    } finally { host.post({ type: 'agentStatus', status: '', phase: '' }); }
  }],
]);

export async function tryHandleSlashCommand(host: SlashCommandHost, text: string): Promise<boolean> {
  const trimmed = text.trim();
  if (!trimmed.startsWith('/')) return false;
  const spaceIdx = trimmed.search(/\s/);
  const cmdName = (spaceIdx === -1 ? trimmed.slice(1) : trimmed.slice(1, spaceIdx)).toLowerCase();
  const arg = spaceIdx === -1 ? '' : trimmed.slice(spaceIdx).trim();

  const extCmd = extensionRegistry.getSlashCommand(cmdName);
  if (extCmd) {
    const out = await extCmd.run(arg);
    if (typeof out === 'string' && out.trim()) host.post({ type: 'info', message: out });
    return true;
  }

  const handler = BUILTIN_COMMANDS.get(cmdName);
  if (!handler) return false;
  await handler(host, arg);
  return true;
}
