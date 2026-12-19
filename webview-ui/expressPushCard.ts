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
