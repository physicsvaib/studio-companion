import { renderMarkdown } from './markdown';
import { collapseOlderToolCards, createCollapsibleToolCard } from './toolCards';
import { renderCompactedCard } from './summaryCards';
import { VsCodeApi } from './types';

export interface AppendHooks {
  mdHooks: {
    onInsertCode: (code: string) => void;
    onRunInTerminal: (command: string) => void;
  };
  vscode: VsCodeApi;
  onRetryLast?: () => void;
  canRetry?: () => boolean;
}

export function appendChatMessage(
  chatLog: HTMLElement,
  role: 'user' | 'assistant' | 'error' | 'info',
  text: string,
  hooks: AppendHooks
): HTMLDivElement {
  chatLog.querySelector('.empty-state')?.remove();

  const div = document.createElement('div');
  div.className = `msg ${role}`;
  if (role === 'assistant') {
    renderMarkdown(div, text, hooks.mdHooks);
  } else if (role === 'error') {
    const msgSpan = document.createElement('div');
    msgSpan.textContent = text;
    const actions = document.createElement('div');
    actions.className = 'error-actions';
    if (hooks.onRetryLast && (!hooks.canRetry || hooks.canRetry())) {
      const retryBtn = document.createElement('button');
      retryBtn.type = 'button';
      retryBtn.className = 'btn mini primary';
      retryBtn.textContent = '↻ Retry';
      retryBtn.addEventListener('click', () => hooks.onRetryLast?.());
      actions.appendChild(retryBtn);
    }
    const logsBtn = document.createElement('button');
    logsBtn.type = 'button';
    logsBtn.className = 'btn mini secondary';
    logsBtn.textContent = 'Open Logs';
    logsBtn.addEventListener('click', () => hooks.vscode.postMessage({ type: 'openLogs' }));
    actions.appendChild(logsBtn);
    div.append(msgSpan, actions);
  } else {
    div.textContent = text;
  }
  chatLog.appendChild(div);
  return div;
}

export function restoreSessionMessages(
  chatLog: HTMLElement,
  items: any[],
  hooks: AppendHooks,
  showEmptyState: () => void,
  forceScrollToBottom: () => void
) {
  chatLog.innerHTML = '';
  if (items.length === 0) {
    showEmptyState();
    return;
  }
  const recent = items.length > 60 ? items.slice(-60) : items;
  for (const item of recent) {
    if (item.type === 'user' || item.type === 'assistant' || item.type === 'error' || item.type === 'info') {
      appendChatMessage(chatLog, item.type, item.text || '', hooks);
    } else if (item.type === 'think') {
      const card = document.createElement('details');
      card.className = 'think-card';
      const summary = document.createElement('summary');
      summary.textContent = 'Thought process';
      const body = document.createElement('div');
      body.className = 'think-body';
      body.textContent = item.text || '';
      card.append(summary, body);
      chatLog.appendChild(card);
    } else if (item.type === 'tool') {
      const card = createCollapsibleToolCard({
        toolName: item.toolName || 'tool',
        badgeText: '✓ Done',
        badgeClass: 'done',
        argsText: item.toolArgs,
        resultText: item.toolResult ? String(item.toolResult) : undefined,
        diff: item.diff,
        openByDefault: false,
        onOpenFile: (path) => hooks.vscode.postMessage({ type: 'openFile', path }),
      });
      chatLog.appendChild(card);
    } else if (item.type === 'compacted' && item.compactResult) {
      renderCompactedCard(item.compactResult, chatLog);
    }
  }
  collapseOlderToolCards(chatLog);
  forceScrollToBottom();
}
