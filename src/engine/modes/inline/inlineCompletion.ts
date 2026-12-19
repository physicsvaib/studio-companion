import * as vscode from 'vscode';
import { resolveClampedInt } from '../../../core/config/contextConfigTypes';
import { LMStudioClient } from '../../../infra/llm/client';
import { cleanCompletionText, extractFimContext, requestInlineSuggestion } from './inlineContext';

export { cleanCompletionText };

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
        const clearResolve = (items: vscode.InlineCompletionItem[]) => {
          cancelSub.dispose();
          if (this.pendingResolve === resolve) this.pendingResolve = undefined;
          resolve(items);
        };
        if (token.isCancellationRequested || this.client.isBusy()) { clearResolve([]); return; }
        const { prefix, suffix } = extractFimContext(document, position, contextLines);
        if (!prefix.trim() && context.triggerKind === vscode.InlineCompletionTriggerKind.Automatic) { clearResolve([]); return; }

        const ac = new AbortController();
        this.activeAbort = ac;
        try {
          const items = await requestInlineSuggestion({ client: this.client, model, prefix, suffix, maxTokens, languageId: document.languageId, position, signal: ac.signal, token });
          clearResolve(items);
        } finally {
          if (this.activeAbort === ac) this.activeAbort = undefined;
        }
      }, debounceMs);
    });
  }
}
