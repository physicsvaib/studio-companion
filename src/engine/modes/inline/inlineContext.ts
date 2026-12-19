import * as vscode from 'vscode';
import { LMStudioClient } from '../../../infra/llm/client';
import { logInfo } from '../../../core/logging/logger';

export function cleanCompletionText(raw: string): string {
  let text = (raw || '').replace(/<think>[\s\S]*?<\/think>/gi, '');
  text = text.replace(/<\|fim_(?:prefix|suffix|middle|pad)\|>/g, '').replace(/<CURSOR>/g, '');
  const trimmed = text.trim();
  if (trimmed.startsWith('```')) {
    const lines = trimmed.split(/\r?\n/);
    if (lines[0].startsWith('```')) lines.shift();
    if (lines.length > 0 && lines[lines.length - 1].trim() === '```') lines.pop();
    text = lines.join('\n');
  }
  return text.replace(/^\r?\n+/, '').replace(/\s+$/, '');
}

export function extractFimContext(
  document: vscode.TextDocument,
  position: vscode.Position,
  contextLines: number
): { prefix: string; suffix: string } {
  const startLine = Math.max(0, position.line - contextLines);
  const endLine = Math.min(document.lineCount - 1, position.line + 15);
  const prefix = document.getText(new vscode.Range(startLine, 0, position.line, position.character));
  const endChar = document.lineAt(endLine).text.length;
  const suffix = document.getText(new vscode.Range(position.line, position.character, endLine, endChar));
  return { prefix, suffix };
}

export async function requestInlineSuggestion(opts: {
  client: LMStudioClient;
  model: string;
  prefix: string;
  suffix: string;
  maxTokens: number;
  languageId: string;
  position: vscode.Position;
  signal: AbortSignal;
  token: vscode.CancellationToken;
}): Promise<vscode.InlineCompletionItem[]> {
  try {
    const raw = await opts.client.completeInline(
      opts.model,
      opts.prefix,
      opts.suffix,
      opts.maxTokens,
      opts.languageId,
      opts.signal
    );
    if (opts.signal.aborted || opts.token.isCancellationRequested) return [];
    const cleaned = cleanCompletionText(raw);
    if (!cleaned) return [];
    return [new vscode.InlineCompletionItem(cleaned, new vscode.Range(opts.position, opts.position))];
  } catch (err) {
    if (!(err instanceof Error && err.name === 'AbortError')) {
      logInfo('InlineCompletion', `Skipped suggestion: ${err instanceof Error ? err.message : String(err)}`);
    }
    return [];
  }
}
