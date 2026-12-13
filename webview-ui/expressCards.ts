import { escapeHtml } from './markdown';
import { VsCodeApi } from './types';

export interface CardContext {
  chatLog: HTMLElement;
  vscode: VsCodeApi;
  registerAction: (el: HTMLElement) => void;
  setPlanEditMode: (enabled: boolean) => void;
  prefillAndFocus: (text: string) => void;
  triggerPush: () => void;
  scrollToBottomIfPinned: () => void;
}

export function renderExpressPushCard(msg: any, ctx: CardContext) {
  const card = document.createElement('div');
  card.className = 'express-card';
  const header = document.createElement('div');
  header.className = 'express-header';
  header.innerHTML = `<span class="express-title">Express Branch Ready to Push</span><span class="express-badge">${escapeHtml(String(msg.commitCount || 0))} commit(s)</span>`;
  const detail = document.createElement('div');
  detail.className = 'express-outcome';
  detail.innerHTML = `Branch <code>${escapeHtml(msg.branchName || '')}</code> has committed handoff steps. Push to origin?`;

  const actions = document.createElement('div');
  actions.className = 'tool-actions';
  const pushBtn = document.createElement('button');
  pushBtn.className = 'btn primary mini';
  pushBtn.textContent = '↑ Push Branch';
  pushBtn.onclick = () => {
    actions.remove();
    ctx.vscode.postMessage({ type: 'pushExpressBranch', branchName: msg.branchName });
  };
  const keepBtn = document.createElement('button');
  keepBtn.className = 'btn ghost mini';
  keepBtn.textContent = 'Keep Local';
  keepBtn.onclick = () => actions.remove();

  actions.append(pushBtn, keepBtn);
  ctx.registerAction(actions);
  card.append(header, detail, actions);
  ctx.chatLog.appendChild(card);
  ctx.scrollToBottomIfPinned();
}

export function renderExpressEscalationCard(msg: any, ctx: CardContext) {
  const card = document.createElement('div');
  card.className = 'express-card escalation';
  const title = document.createElement('div');
  title.className = 'express-title';
  title.textContent = msg.guidanceResult
    ? 'Your suggested approach failed — need more input'
    : `Escalated after ${msg.attempts} failed attempt(s)`;

  const nodes: HTMLElement[] = [title];

  if (msg.guidanceResult) {
    const gNote = document.createElement('div');
    gNote.className = 'escalation-guidance-note';
    gNote.textContent = String(msg.guidanceResult);
    nodes.push(gNote);
  }

  const detail = document.createElement('div');
  detail.className = 'express-outcome';
  detail.textContent = `Latest: ${msg.taskTitle} — Error: ${msg.error}`;
  nodes.push(detail);

  const attempts = Array.isArray(msg.failedAttempts) ? msg.failedAttempts : [];
  if (attempts.length > 0) {
    const list = document.createElement('div');
    list.className = 'escalation-history';
    list.innerHTML = `<div class="escalation-history-hdr">Everything tried that failed (${attempts.length}):</div>` +
      attempts.map((a: any, i: number) =>
        `<div class="escalation-attempt"><strong>${i + 1}.</strong> <code>${escapeHtml(String(a.tool || ''))}(${escapeHtml(String(a.args || ''))})</code><div class="escalation-attempt-err">${escapeHtml(String(a.error || ''))}</div></div>`
      ).join('');
    nodes.push(list);
  }

  const input = document.createElement('input');
  input.className = 'guidance-input';
  input.type = 'text';
  input.placeholder = 'Tell me what to try next or clarify...';

  const actions = document.createElement('div');
  actions.className = 'tool-actions';
  const respond = (action: 'retry' | 'skip' | 'stop') => {
    actions.remove();
    input.remove();
    ctx.vscode.postMessage({
      type: 'escalationResponse',
      action,
      guidance: action === 'retry' ? input.value.trim() : undefined,
    });
  };

  const retryBtn = document.createElement('button');
  retryBtn.className = 'btn primary mini';
  retryBtn.textContent = 'Try Input';
  retryBtn.onclick = () => respond('retry');

  const skipBtn = document.createElement('button');
  skipBtn.className = 'btn secondary mini';
  skipBtn.textContent = 'Skip Task';
  skipBtn.onclick = () => respond('skip');

  const openBtn = document.createElement('button');
  openBtn.className = 'btn ghost mini';
  openBtn.textContent = 'handoff.md';
  openBtn.onclick = () => ctx.vscode.postMessage({ type: 'openHandoff' });

  const stopBtn = document.createElement('button');
  stopBtn.className = 'btn ghost mini';
  stopBtn.textContent = 'Stop';
  stopBtn.onclick = () => respond('stop');

  actions.append(retryBtn, skipBtn, openBtn, stopBtn);
  ctx.registerAction(actions);
  card.append(...nodes, input, actions);
  ctx.chatLog.appendChild(card);
  ctx.scrollToBottomIfPinned();
}
