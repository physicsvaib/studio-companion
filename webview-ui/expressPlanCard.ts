import { escapeHtml } from './markdown';
import type { CardContext } from './expressCards';

export function renderExpressPlanCard(
  msg: any,
  ctx: CardContext,
  onSetActiveActions: (el: HTMLElement | null) => void
) {
  ctx.chatLog.querySelector('.empty-state')?.remove();

  const card = document.createElement('div');
  card.className = 'express-card';

  const header = document.createElement('div');
  header.className = 'express-header';
  const methBadge =
    msg.methodology && msg.methodology !== 'standard'
      ? `<span class="express-badge">${escapeHtml(msg.methodologyLabel || msg.methodology)}</span>`
      : '';
  header.innerHTML =
    `<span class="express-title">Express Plan Ready</span><div class="tool-actions">${methBadge}<span class="express-badge">Context Cleared</span></div>`;

  const outcome = document.createElement('div');
  outcome.className = 'express-outcome';
  outcome.textContent = msg.userOutcome || '';

  const ol = document.createElement('ol');
  ol.className = 'express-tasks';
  for (const t of msg.tasks || []) {
    const li = document.createElement('li');
    li.textContent = t.title;
    ol.appendChild(li);
  }

  const actions = document.createElement('div');
  actions.className = 'tool-actions';
  onSetActiveActions(actions);

  const approveBtn = document.createElement('button');
  approveBtn.className = 'btn primary mini';
  approveBtn.textContent = '✓ Approve & Run';
  approveBtn.onclick = () => {
    ctx.setPlanEditMode(false);
    actions.remove();
    onSetActiveActions(null);
    ctx.vscode.postMessage({ type: 'approveExpressPlan' });
  };

  const editBtn = document.createElement('button');
  editBtn.className = 'btn secondary mini';
  editBtn.textContent = '✎ Edit Plan';
  editBtn.onclick = () => ctx.setPlanEditMode(true);

  const openBtn = document.createElement('button');
  openBtn.className = 'btn ghost mini';
  openBtn.textContent = 'handoff.md';
  openBtn.onclick = () => ctx.vscode.postMessage({ type: 'openHandoff' });

  const cancelBtn = document.createElement('button');
  cancelBtn.className = 'btn ghost mini';
  cancelBtn.textContent = 'Cancel';
  cancelBtn.onclick = () => {
    ctx.setPlanEditMode(false);
    actions.remove();
    onSetActiveActions(null);
    ctx.vscode.postMessage({ type: 'cancelExpressPlan' });
  };

  actions.append(approveBtn, editBtn, openBtn, cancelBtn);
  ctx.registerAction(actions);
  card.append(header, outcome);

  if (Array.isArray(msg.assumptions) && msg.assumptions.length > 0) {
    const assumpWrap = document.createElement('div');
    assumpWrap.className = 'assumptions-box';
    assumpWrap.innerHTML = '<div class="assumptions-title">Assumptions &amp; Inputs Taken In:</div>';
    const aList = document.createElement('ul');
    aList.className = 'assumptions-list';
    for (const a of msg.assumptions) {
      const li = document.createElement('li');
      li.textContent = a;
      aList.appendChild(li);
    }
    assumpWrap.appendChild(aList);
    card.appendChild(assumpWrap);
  }

  card.append(ol, actions);
  ctx.chatLog.appendChild(card);
  ctx.scrollToBottomIfPinned();
}
