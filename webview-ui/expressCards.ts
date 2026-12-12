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
  title.textContent = `Escalated after ${msg.attempts} failed attempts`;
  const detail = document.createElement('div');
  detail.className = 'express-outcome';
  detail.textContent = `Task: ${msg.taskTitle} — Error: ${msg.error}`;
  const input = document.createElement('input');
  input.className = 'guidance-input';
  input.type = 'text';
  input.placeholder = 'Optional guidance or fix to log in problem_faced.md...';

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
  retryBtn.textContent = 'Retry';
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
  card.append(title, detail, input, actions);
  ctx.chatLog.appendChild(card);
  ctx.scrollToBottomIfPinned();
}
