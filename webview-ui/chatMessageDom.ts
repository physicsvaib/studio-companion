import { renderMarkdown } from './markdown';
import { VsCodeApi } from './types';

export interface AppendHooks {
  mdHooks: {
    onInsertCode: (code: string) => void;
    onRunInTerminal: (command: string) => void;
  };
  vscode: VsCodeApi;
  onRetryLast?: () => void;
  canRetry?: () => boolean;
  onReusePrompt?: (text: string) => void;
}

export function attachMsgHoverActions(div: HTMLDivElement, role: 'user' | 'assistant', rawText: string, hooks: AppendHooks) {
  const bar = document.createElement('div');
  bar.className = 'msg-hover-actions';
  const copyBtn = document.createElement('button');
  copyBtn.type = 'button';
  copyBtn.className = 'btn ghost mini';
  copyBtn.textContent = 'Copy';
  copyBtn.onclick = () => {
    const content = role === 'assistant' ? (div.innerText || rawText) : rawText;
    void navigator.clipboard?.writeText(content.replace(/\s*Copy(\s*↻ Reuse)?\s*$/, '').trim());
    copyBtn.textContent = 'Copied';
    setTimeout(() => (copyBtn.textContent = 'Copy'), 1100);
  };
  bar.appendChild(copyBtn);
  if (role === 'user' && hooks.onReusePrompt) {
    const reuseBtn = document.createElement('button');
    reuseBtn.type = 'button';
    reuseBtn.className = 'btn ghost mini';
    reuseBtn.textContent = '↻ Reuse';
    reuseBtn.title = 'Load prompt into input box';
    reuseBtn.onclick = () => hooks.onReusePrompt?.(rawText);
    bar.appendChild(reuseBtn);
  }
  div.appendChild(bar);
}

function buildErrorActions(hooks: AppendHooks): HTMLDivElement {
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
  return actions;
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
    if (text.trim()) attachMsgHoverActions(div, 'assistant', text, hooks);
  } else if (role === 'error') {
    const msgSpan = document.createElement('div');
    msgSpan.textContent = text;
    div.append(msgSpan, buildErrorActions(hooks));
  } else {
    div.textContent = text;
    if (role === 'user' && text.trim()) attachMsgHoverActions(div, 'user', text, hooks);
  }
  chatLog.appendChild(div);
  return div;
}
