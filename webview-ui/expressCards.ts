import { escapeHtml } from './markdown';
import { CardContext, renderExpressPushCard } from './expressPushCard';

export type { CardContext };
export { renderExpressPushCard };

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

  const searchRetryBtn = document.createElement('button');
  searchRetryBtn.className = 'btn primary mini';
  searchRetryBtn.textContent = 'Search Online & Retry';
  searchRetryBtn.onclick = () => {
    const errText = String(msg.error || msg.taskTitle || '').replace(/\s+/g, ' ').trim().slice(0, 200);
    const note = input.value.trim();
    input.value = `Search online first using web_search for "${errText}" and apply the fix.${note ? ` User note: ${note}` : ''}`;
    respond('retry');
  };

  const retryBtn = document.createElement('button');
  retryBtn.className = 'btn secondary mini';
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

  actions.append(searchRetryBtn, retryBtn, skipBtn, openBtn, stopBtn);
  ctx.registerAction(actions);
  card.append(...nodes, input, actions);
  ctx.chatLog.appendChild(card);
  ctx.scrollToBottomIfPinned();
}
