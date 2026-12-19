import * as vscode from 'vscode';
import { ensureRulesFile, ensureRulesetFile } from '../../core/config/ruleset';
import { ensureThemeConfig } from '../../core/config/themeConfig';
import { ensurePersonasDir } from '../../personas/personas';
import { ensurePipelinesDir } from '../../pipelines/pipelines';

function toSlug(raw: string): string {
  return raw.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
}

async function openOrCreateTextFile(fileUri: vscode.Uri, defaultContent: string): Promise<void> {
  try { await vscode.workspace.fs.stat(fileUri); }
  catch { await vscode.workspace.fs.writeFile(fileUri, Buffer.from(defaultContent, 'utf8')); }
  await vscode.window.showTextDocument(await vscode.workspace.openTextDocument(fileUri), { preview: false });
}

async function openConfigPath(resolver: () => Promise<string | null>, emptyMsg: string): Promise<void> {
  const filePath = await resolver();
  if (!filePath) { vscode.window.showInformationMessage(emptyMsg); return; }
  await vscode.window.showTextDocument(await vscode.workspace.openTextDocument(vscode.Uri.file(filePath)), { preview: false });
}

export async function createPersonaCommand(): Promise<void> {
  const dirPath = await ensurePersonasDir();
  if (!dirPath) { vscode.window.showInformationMessage('Open a workspace folder to create personas in .studio_companion/config/personas/.'); return; }
  const rawName = await vscode.window.showInputBox({ prompt: 'Enter persona handle (e.g. security-auditor, product-manager)', placeHolder: 'security-auditor' });
  const slug = rawName ? toSlug(rawName) : '';
  if (!slug) return;
  await openOrCreateTextFile(vscode.Uri.joinPath(vscode.Uri.file(dirPath), `${slug}.md`), `# ${rawName!.trim()}\n\nDescribe this persona's role, priorities, and rules here.\n`);
}

export async function createPipelineCommand(): Promise<void> {
  const dirPath = await ensurePipelinesDir();
  if (!dirPath) { vscode.window.showInformationMessage('Open a workspace folder to create pipelines in .studio_companion/config/pipelines/.'); return; }
  const rawName = await vscode.window.showInputBox({ prompt: 'Enter pipeline ID (e.g. strict-qa, docs-only)', placeHolder: 'strict-qa' });
  const slug = rawName ? toSlug(rawName) : '';
  if (!slug) return;
  const starter = {
    id: slug, name: rawName!.trim(), description: 'Custom sandboxed multi-stage pipeline with state machine.',
    stateMachine: { initialState: 'ANALYZE', states: ['ANALYZE', 'EXECUTE', 'DONE'], transitions: { ANALYZE: { onSuccess: 'EXECUTE' }, EXECUTE: { onSuccess: 'DONE', onFailure: 'EXECUTE', maxVisits: 2 } } },
    stages: [
      { id: 'analyze', state: 'ANALYZE', name: 'Analyze', modelTier: 'primary', prompt: 'Analyze the request:\n\n{{request}}', sandbox: { readOnly: true, allowTerminal: false, maxSteps: 8 }, gate: 'approval' },
      { id: 'execute', state: 'EXECUTE', name: 'Execute', modelTier: 'primary', prompt: 'Implement the approved plan:\n\n{{request}}\n\nPlan:\n{{prev_output}}', sandbox: { writablePaths: ['src/**', 'tests/**'], maxSteps: 14 }, onFailure: 'retry', maxRetries: 1 },
    ],
  };
  await openOrCreateTextFile(vscode.Uri.joinPath(vscode.Uri.file(dirPath), `${slug}.json`), JSON.stringify(starter, null, 2) + '\n');
}

export const editThemeConfigCommand = (): Promise<void> => openConfigPath(ensureThemeConfig, 'Open a workspace folder to edit .studio_companion/config/theme_config.json.');
export const editDesignRulesCommand = (): Promise<void> => openConfigPath(ensureRulesFile, 'Open a workspace folder to edit .studio_companion/config/rules.md.');
export const editRulesetCommand = (): Promise<void> => openConfigPath(ensureRulesetFile, 'Open a workspace folder to edit .studio_companion/config/ruleset.md.');

export async function editSystemPromptCommand(): Promise<void> {
  const root = vscode.workspace.workspaceFolders?.[0]?.uri;
  if (!root) { vscode.window.showInformationMessage('Open a workspace folder to edit .studio_companion/config/system_prompt.md.'); return; }
  const dirUri = vscode.Uri.joinPath(root, '.studio_companion', 'config');
  const fileUri = vscode.Uri.joinPath(dirUri, 'system_prompt.md');
  const legacyUri = vscode.Uri.joinPath(root, '.studio_companion', 'system_prompt.md');
  await vscode.workspace.fs.createDirectory(dirUri);
  try { await vscode.workspace.fs.stat(fileUri); }
  catch {
    try {
      const legacyBytes = await vscode.workspace.fs.readFile(legacyUri);
      await vscode.workspace.fs.writeFile(fileUri, legacyBytes);
      await vscode.workspace.fs.delete(legacyUri, { useTrash: false });
    } catch {
      await vscode.workspace.fs.writeFile(fileUri, Buffer.from('# Project System Instructions\n\nAdd coding conventions, architecture rules, or preferred commands for Studio Companion here.\n', 'utf8'));
    }
  }
  await vscode.window.showTextDocument(await vscode.workspace.openTextDocument(fileUri), { preview: false });
}
