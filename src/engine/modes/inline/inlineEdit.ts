import * as vscode from 'vscode';
import { LMStudioClient } from '../../../infra/llm/client';
import { DiffContentProvider } from '../../../tools/diffProvider';

function stripCodeFences(raw: string): string {
  const cleaned = raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  const match = cleaned.match(/^```[a-zA-Z0-9_-]*\n([\s\S]*?)\n```$/);
  return match ? match[1] : cleaned;
}

export async function runInlineQuickEdit(
  client: LMStudioClient,
  diffProvider: DiffContentProvider,
  modelId: string
): Promise<void> {
  if (!modelId) {
    vscode.window.showWarningMessage('Studio Companion: Select a model first to use Inline Edit.');
    return;
  }
  const editor = vscode.window.activeTextEditor;
  if (!editor) {
    vscode.window.showInformationMessage('Open a file in the editor to use Studio Companion Inline Edit.');
    return;
  }

  const sel = editor.selection;
  const range = sel.isEmpty ? editor.document.lineAt(sel.active.line).range : new vscode.Range(sel.start, sel.end);
  const originalText = editor.document.getText(range);
  const instruction = await vscode.window.showInputBox({
    prompt: 'Studio Companion Inline Edit',
    placeHolder: 'Describe how to edit the selected code (e.g. "Add error handling")',
  });
  if (!instruction?.trim()) return;

  const relPath = vscode.workspace.asRelativePath(editor.document.uri, false);
  const fullText = editor.document.getText();
  const replacement = await vscode.window.withProgress(
    { location: vscode.ProgressLocation.Notification, title: `Studio Companion: Editing ${relPath}...`, cancellable: true },
    async (_p, token) => {
      const ac = new AbortController();
      token.onCancellationRequested(() => ac.abort());
      const raw = await client.completeOnce(
        modelId,
        [
          {
            role: 'system',
            content: 'You are an inline code editor. Return ONLY the replacement code for the selected snippet—no explanations, no markdown fences.',
          },
          {
            role: 'user',
            content: `File: ${relPath} (${editor.document.languageId})\nInstruction: ${instruction.trim()}\n\nSelected code to replace:\n${originalText}`,
          },
        ],
        ac.signal,
        0.1
      );
      return stripCodeFences(raw);
    }
  );

  if (!replacement || replacement === originalText) return;

  const beforeId = `inline_before_${Date.now()}`;
  const afterId = `inline_after_${Date.now()}`;
  const proposedFull = fullText.slice(0, editor.document.offsetAt(range.start)) + replacement + fullText.slice(editor.document.offsetAt(range.end));
  diffProvider.setContent(beforeId, fullText);
  diffProvider.setContent(afterId, proposedFull);
  let choice: string | undefined;
  try {
    const beforeUri = vscode.Uri.parse(`${DiffContentProvider.scheme}:/${beforeId}/${relPath}`);
    const afterUri = vscode.Uri.parse(`${DiffContentProvider.scheme}:/${afterId}/${relPath}`);
    await vscode.commands.executeCommand('vscode.diff', beforeUri, afterUri, `Inline Edit Preview: ${relPath}`);
    choice = await vscode.window.showInformationMessage(`Apply inline edit to ${relPath}?`, 'Apply', 'Discard');
  } finally {
    diffProvider.clear(beforeId);
    diffProvider.clear(afterId);
  }

  if (choice === 'Apply') {
    const edit = new vscode.WorkspaceEdit();
    edit.replace(editor.document.uri, range, replacement);
    await vscode.workspace.applyEdit(edit);
    await editor.document.save();
  }
}
