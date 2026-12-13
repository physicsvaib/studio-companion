import * as vscode from 'vscode';
import { LMStudioClient } from '../../infra/llm/client';
import { AgentMode } from '../../infra/llm/types';
import { ensureRulesetFile, generateGuidanceFromRuleset, hasGuidanceOrRuleset } from '../../core/config/ruleset';
import { UiMessageRecord } from '../../infra/storage/sessions';

export async function ensureProjectGuidance(opts: {
  client: LMStudioClient;
  modelId: string;
  mode: AgentMode;
  alreadyPrompted: boolean;
  onMarkPrompted: () => void;
  post: (msg: unknown) => void;
}): Promise<void> {
  if (opts.alreadyPrompted || opts.mode === 'readonly') return;
  if (!vscode.workspace.workspaceFolders?.length) return;
  opts.onMarkPrompted();
  if (await hasGuidanceOrRuleset()) return;

  void vscode.window
    .showInformationMessage(
      'Studio Companion: No project guidance found. Add custom rules or generate stack best practices?',
      'Accept Defaults (Best Practices)',
      'Add Custom Rules',
      'Skip'
    )
    .then(async (choice) => {
      if (choice === 'Accept Defaults (Best Practices)') {
        opts.post({ type: 'agentStatus', status: 'Generating project guidance.md...', phase: 'GUIDANCE' });
        await generateGuidanceFromRuleset(opts.client, opts.modelId);
        opts.post({ type: 'agentStatus', status: '', phase: '' });
        vscode.window.showInformationMessage(
          'Studio Companion: Created .studio_companion/scratch_pad/guidance.md with stack best practices.'
        );
      } else if (choice === 'Add Custom Rules') {
        const uri = await ensureRulesetFile();
        if (uri) {
          const doc = await vscode.workspace.openTextDocument(uri);
          await vscode.window.showTextDocument(doc, { preview: false });
          vscode.window.showInformationMessage(
            'Edit .studio_companion/config/ruleset.md and save — Studio Companion will distill it into guidance.md automatically.'
          );
        }
      }
    });
}

export async function exportChatTranscript(uiMessages: UiMessageRecord[], post: (msg: unknown) => void): Promise<void> {
  const root = vscode.workspace.workspaceFolders?.[0]?.uri;
  if (!root || uiMessages.length === 0) {
    post({ type: 'info', message: 'Nothing to export yet.' });
    return;
  }
  const dirUri = vscode.Uri.joinPath(root, '.studio_companion', 'scratch_pad', 'exports');
  await vscode.workspace.fs.createDirectory(dirUri);
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const fileUri = vscode.Uri.joinPath(dirUri, `chat-${stamp}.md`);
  const lines: string[] = [`# Studio Companion Export (${new Date().toLocaleString()})`, ''];
  for (const m of uiMessages) {
    if (m.type === 'user') lines.push(`## User\n\n${m.text}\n`);
    else if (m.type === 'assistant') lines.push(`## Assistant\n\n${m.text}\n`);
    else if (m.type === 'info') lines.push(`> _${m.text}_\n`);
  }
  await vscode.workspace.fs.writeFile(fileUri, Buffer.from(lines.join('\n'), 'utf8'));
  const doc = await vscode.workspace.openTextDocument(fileUri);
  await vscode.window.showTextDocument(doc, { preview: false });
}
