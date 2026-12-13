import * as vscode from 'vscode';
import { LMStudioClient } from '../../../infra/llm/client';
import { resolveClampedInt } from '../../../core/config/contextConfigTypes';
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

export class StudioInlineCompletionProvider implements vscode.InlineCompletionItemProvider, vscode.Disposable {
  private pendingTimer?: ReturnType<typeof setTimeout>;
  private activeAbort?: AbortController;
  private pendingResolve?: (items: vscode.InlineCompletionItem[]) => void;

  constructor(
    private readonly client: LMStudioClient,
    private readonly getActiveModelId: () => string
  ) {}

  private cancelPending(): void {
    if (this.pendingTimer) {
      clearTimeout(this.pendingTimer);
      this.pendingTimer = undefined;
    }
    if (this.activeAbort) {
      this.activeAbort.abort();
      this.activeAbort = undefined;
    }
    if (this.pendingResolve) {
      const res = this.pendingResolve;
      this.pendingResolve = undefined;
      res([]);
    }
  }

  dispose(): void {
    this.cancelPending();
  }

  provideInlineCompletionItems(
    document: vscode.TextDocument,
    position: vscode.Position,
    context: vscode.InlineCompletionContext,
    token: vscode.CancellationToken
  ): Promise<vscode.InlineCompletionItem[]> {
    this.cancelPending();

    const cfg = vscode.workspace.getConfiguration('studioCompanion');
    if (!(cfg.get<boolean>('enableInlineAutocomplete') ?? false)) return Promise.resolve([]);
    if (this.client.isBusy()) return Promise.resolve([]);

    const model = (cfg.get<string>('smallModel') || cfg.get<string>('fastModel') || '').trim() || this.getActiveModelId();
    if (!model) return Promise.resolve([]);

    const debounceMs = resolveClampedInt(null, cfg.get<number>('autocompleteDebounceMs'), 350, 50, 2000);
    const maxTokens = resolveClampedInt(null, cfg.get<number>('autocompleteMaxTokens'), 64, 16, 256);
    const contextLines = resolveClampedInt(null, cfg.get<number>('autocompleteContextLines'), 40, 10, 150);

    return new Promise<vscode.InlineCompletionItem[]>((resolve) => {
      this.pendingResolve = resolve;
      const cancelSub = token.onCancellationRequested(() => {
        cancelSub.dispose();
        this.cancelPending();
      });

      this.pendingTimer = setTimeout(async () => {
        this.pendingTimer = undefined;
        if (token.isCancellationRequested || this.client.isBusy()) {
          cancelSub.dispose();
          if (this.pendingResolve === resolve) this.pendingResolve = undefined;
          resolve([]);
          return;
        }

        const startLine = Math.max(0, position.line - contextLines);
        const endLine = Math.min(document.lineCount - 1, position.line + 15);
        const prefix = document.getText(new vscode.Range(startLine, 0, position.line, position.character));
        const endChar = document.lineAt(endLine).text.length;
        const suffix = document.getText(new vscode.Range(position.line, position.character, endLine, endChar));

        if (!prefix.trim() && context.triggerKind === vscode.InlineCompletionTriggerKind.Automatic) {
          cancelSub.dispose();
          if (this.pendingResolve === resolve) this.pendingResolve = undefined;
          resolve([]);
          return;
        }

        const ac = new AbortController();
        this.activeAbort = ac;
        try {
          const raw = await this.client.completeInline(model, prefix, suffix, maxTokens, document.languageId, ac.signal);
          if (ac.signal.aborted || token.isCancellationRequested) {
            resolve([]);
            return;
          }
          const cleaned = cleanCompletionText(raw);
          if (!cleaned) {
            resolve([]);
            return;
          }
          resolve([new vscode.InlineCompletionItem(cleaned, new vscode.Range(position, position))]);
        } catch (err) {
          if (!(err instanceof Error && err.name === 'AbortError')) {
            logInfo('InlineCompletion', `Skipped suggestion: ${err instanceof Error ? err.message : String(err)}`);
          }
          resolve([]);
        } finally {
          cancelSub.dispose();
          if (this.activeAbort === ac) this.activeAbort = undefined;
          if (this.pendingResolve === resolve) this.pendingResolve = undefined;
        }
      }, debounceMs);
    });
  }
}
