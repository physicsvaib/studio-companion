import { appendWorkLog, clearSessionScratchFiles } from '../../infra/storage/scratchpad';
import { normalizeThemeName, writeThemeSelection } from '../../core/config/themeConfig';
import { commitSelfChangesAndPush } from '../../tools/gitSelfChanges';
import { extensionRegistry } from '../../extensions/extensionRegistry';
import { BuiltinSlashHandler, SlashCommandHost } from './slashCommandTypes';
import { handleMcpSlash, handlePersonaSlash, handlePipelineSlash, handlePromptsSlash, handleRefreshPersonasSlash, handleRulesetSlash, handleSkillsSlash } from './slashExtensionCommands';
import { handleFactsSlash, handleInsightsSlash, handleQuizSlash } from './slashPulseCommands';
import { handleQualityCheckSlash, handleRefactorSlash } from './slashQualityCommands';

export { SlashCommandHost } from './slashCommandTypes';

const BUILTIN_COMMANDS = new Map<string, BuiltinSlashHandler>([
  ['clear', async (host) => {
    host.stickyPersonaId = null; host.clearAttachments(); host.resetActiveSessionView();
    await clearSessionScratchFiles(); host.emitAttachments(); host.emitContextUsage();
    void appendWorkLog({ phase: 'SYSTEM', action: 'Cleared chat, attachments, and scratchpad context.', detail: 'Files: none · Outcome: Fresh session started' });
    host.post({ type: 'info', message: 'Cleared chat history, attached files, and scratchpad context.' });
  }],
  ['compact', async (host, arg) => { await host.runCompaction(arg); }],
  ['project_read', async (host) => { await host.runProjectRead(); }],
  ['project_index', async (host) => { await host.runProjectIndex(); }],
  ['theme', async (host, arg) => {
    const cfg = await writeThemeSelection(normalizeThemeName(arg));
    host.post({ type: 'themeChanged', theme: cfg.theme, fontFamily: cfg.fontFamily, overrides: cfg.overrides });
    host.post({ type: 'info', message: `Switched panel theme to "${cfg.theme}".` });
  }],
  ['pipeline', handlePipelineSlash],
  ['persona', handlePersonaSlash],
  ['mcp', handleMcpSlash],
  ['skills', handleSkillsSlash],
  ['prompts', handlePromptsSlash],
  ['insights', handleInsightsSlash],
  ['quiz', handleQuizSlash],
  ['facts', handleFactsSlash],
  ['quality_check', handleQualityCheckSlash],
  ['refactor', handleRefactorSlash],
  ['refresh_personas', handleRefreshPersonasSlash],
  ['ruleset', handleRulesetSlash],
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
