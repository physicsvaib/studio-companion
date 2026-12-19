import { AppendHooks, appendChatMessage, attachMsgHoverActions } from './chatMessageDom';
import { collapseOlderToolCards, createCollapsibleToolCard } from './toolCards';
import { renderCompactedCard } from './summaryCards';

export type { AppendHooks };
export { appendChatMessage, attachMsgHoverActions };

export function restoreSessionMessages(
  chatLog: HTMLElement,
  items: any[],
  hooks: AppendHooks,
  showEmptyState: () => void,
  forceScrollToBottom: () => void
) {
  chatLog.innerHTML = '';
  if (items.length === 0) { showEmptyState(); return; }
  const recent = items.length > 60 ? items.slice(-60) : items;
  for (const item of recent) {
    if (item.type === 'user' || item.type === 'assistant' || item.type === 'error' || item.type === 'info') {
      appendChatMessage(chatLog, item.type, item.text || '', hooks);
      continue;
    }
    if (item.type === 'think') {
      const card = document.createElement('details');
      card.className = 'think-card';
      const summary = document.createElement('summary');
      summary.textContent = 'Thought process';
      const body = document.createElement('div');
      body.className = 'think-body';
      body.textContent = item.text || '';
      card.append(summary, body);
      chatLog.appendChild(card);
      continue;
    }
    if (item.type === 'tool') {
      chatLog.appendChild(createCollapsibleToolCard({
        toolName: item.toolName || 'tool',
        badgeText: '✓ Done',
        badgeClass: 'done',
        argsText: item.toolArgs,
        resultText: item.toolResult ? String(item.toolResult) : undefined,
        diff: item.diff,
        openByDefault: false,
        onOpenFile: (path) => hooks.vscode.postMessage({ type: 'openFile', path }),
      }));
      continue;
    }
    if (item.type === 'compacted' && item.compactResult) {
      renderCompactedCard(item.compactResult, chatLog);
    }
  }
  collapseOlderToolCards(chatLog);
  forceScrollToBottom();
}
