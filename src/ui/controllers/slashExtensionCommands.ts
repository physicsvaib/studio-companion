import * as vscode from 'vscode';
import { ensureRulesetFile } from '../../core/config/ruleset';
import { ensureStarterPrompt, listPromptTemplates } from '../../extensions/promptsLoader';
import { ensureStarterSkill, listSkills } from '../../extensions/skillsLoader';
import { defaultMcpManager } from '../../infra/mcp/mcpManager';
import { listPersonas, refreshStarterPersonas } from '../../personas/personas';
import { listPipelines } from '../../pipelines/pipelines';
import { SlashCommandHost } from './slashCommandTypes';

async function openFileIfPresent(filePath: string | null | undefined): Promise<void> {
  if (!filePath) return;
  await vscode.window.showTextDocument(await vscode.workspace.openTextDocument(vscode.Uri.file(filePath)), { preview: false });
}

export async function handlePipelineSlash(host: SlashCommandHost, arg: string): Promise<void> {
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
}

export async function handlePersonaSlash(host: SlashCommandHost, rawArg: string): Promise<void> {
  const arg = rawArg.replace(/^#/, '');
  if (!arg || arg.toLowerCase() === 'off' || arg.toLowerCase() === 'none') {
    host.stickyPersonaId = null; host.post({ type: 'info', message: 'Cleared sticky persona.' }); return;
  }
  const match = (await listPersonas()).find((x) => x.id.toLowerCase() === arg.toLowerCase());
  if (!match) { host.post({ type: 'error', message: `Persona "${arg}" not found in .studio_companion/config/personas/.` }); return; }
  host.stickyPersonaId = match.id;
  host.post({ type: 'info', message: `Pinned sticky persona: #${match.id} (${match.name}). Use /persona off to clear.` });
}

export async function handleMcpSlash(host: SlashCommandHost, arg: string): Promise<void> {
  const sub = arg.trim().toLowerCase();
  if (sub === 'init') { await openFileIfPresent(await defaultMcpManager.ensureConfigFile()); return; }
  const statuses = sub === 'reload' ? await defaultMcpManager.refreshAll() : defaultMcpManager.listStatus();
  if (statuses.length === 0) {
    host.post({ type: 'info', message: 'No active MCP servers. Run `/mcp init` to create `.studio_companion/extensions/mcps/mcp.json`, then `/mcp reload`.' });
    return;
  }
  const lines = statuses.map((s) => s.connected ? `- **${s.name}** (${s.transport}): ${s.toolCount} tool(s), ${s.promptCount ?? 0} prompt(s), ${s.resourceCount ?? 0} resource(s)` : `- **${s.name}** (${s.transport}): failed (${s.error})`);
  host.post({ type: 'info', message: `MCP Servers:\n${lines.join('\n')}` });
}

export async function handleSkillsSlash(host: SlashCommandHost, arg: string): Promise<void> {
  if (arg.trim().toLowerCase() === 'init') { await openFileIfPresent(await ensureStarterSkill()); return; }
  const all = await listSkills();
  if (!all.length) { host.post({ type: 'info', message: 'No skills in `.studio_companion/extensions/skills/`. Run `/skills init` to create a starter `SKILL.md`.' }); return; }
  host.post({ type: 'info', message: `Skills:\n${all.map((s) => `- **${s.name}** (\`$${s.id}\`): ${s.description}`).join('\n')}` });
}

export async function handlePromptsSlash(host: SlashCommandHost, arg: string): Promise<void> {
  if (arg.trim().toLowerCase() === 'init') { await openFileIfPresent(await ensureStarterPrompt()); return; }
  const all = await listPromptTemplates();
  if (!all.length) { host.post({ type: 'info', message: 'No prompt templates in `.studio_companion/extensions/prompts/`. Run `/prompts init` to create one.' }); return; }
  host.post({ type: 'info', message: `Prompt Templates:\n${all.map((p) => `- \`/${p.id}\`: ${p.description}`).join('\n')}` });
}

export async function handleRefreshPersonasSlash(host: SlashCommandHost): Promise<void> {
  const n = await refreshStarterPersonas();
  host.post({ type: 'info', message: n ? `Refreshed ${n} starter persona(s) in .studio_companion/config/personas/.` : 'Open a workspace folder first.' });
}

export async function handleRulesetSlash(): Promise<void> {
  await openFileIfPresent(await ensureRulesetFile());
}
