import { escapeHtml } from './markdown';
import type { CardContext } from './expressCards';

export function renderDoubtCard(msg: any, ctx: CardContext) {
  const d = msg.doubt;
  if (!d) return;
  ctx.chatLog.querySelector('.empty-state')?.remove();

  const card = document.createElement('div');
  card.className = 'express-card doubt-card';
  const header = document.createElement('div');
  header.className = 'express-header';
  header.innerHTML = `<span class="express-title">${escapeHtml(d.title || 'Confirm Intent & Cases')}</span><span class="express-badge">${escapeHtml(msg.label || 'DD')}</span>`;
  const q = document.createElement('div');
  q.className = 'express-outcome';
  q.textContent = d.question || '';
  card.append(header, q);

  if (Array.isArray(d.assumptions) && d.assumptions.length > 0) {
    const assumpWrap = document.createElement('div');
    assumpWrap.className = 'assumptions-box';
    assumpWrap.innerHTML = '<div class="assumptions-title">Assumptions taken in:</div>';
    const ul = document.createElement('ul');
    ul.className = 'assumptions-list';
    for (const a of d.assumptions) {
      const li = document.createElement('li');
      li.textContent = a;
      ul.appendChild(li);
    }
    assumpWrap.appendChild(ul);
    card.appendChild(assumpWrap);
  }

  const multiSelect = d.multiSelect !== false;
  const selectedSet = new Set<string>();
  const pills: HTMLButtonElement[] = [];
  const optsWrap = document.createElement('div');
  optsWrap.className = 'doubt-options';
  for (const opt of d.options || []) {
    const pill = document.createElement('button');
    pill.type = 'button';
    pill.className = 'doubt-option-pill';
    pill.textContent = opt;
    pill.onclick = () => {
      if (selectedSet.has(opt)) {
        selectedSet.delete(opt); pill.classList.remove('selected'); return;
      }
      if (!multiSelect) { selectedSet.clear(); for (const p of pills) p.classList.remove('selected'); }
      selectedSet.add(opt); pill.classList.add('selected');
    };
    pills.push(pill);
    optsWrap.appendChild(pill);
  }

  const otherInput = document.createElement('input');
  otherInput.type = 'text';
  otherInput.className = 'guidance-input';
  otherInput.placeholder = d.placeholder || 'Other (enter custom cases, scenarios, or constraints)...';

  const actions = document.createElement('div');
  actions.className = 'tool-actions';
  const finish = (skipped: boolean) => {
    const selected = Array.from(selectedSet);
    const otherText = otherInput.value.trim();
    optsWrap.remove(); otherInput.remove(); actions.remove();
    const summary = document.createElement('div');
    summary.className = 'doubt-summary';
    const parts = [...selected, ...(otherText ? [`Other: ${otherText}`] : [])];
    summary.textContent = skipped ? 'Skipped — proceeding with stated assumptions'
      : parts.length ? `Selected: ${parts.join(' · ')}` : 'Proceeding with stated assumptions';
    card.appendChild(summary);
    ctx.vscode.postMessage({ type: 'doubtResponse', skipped, selected: skipped ? [] : selected, otherText: skipped ? '' : otherText });
  };

  const submitBtn = document.createElement('button');
  submitBtn.className = 'btn primary mini';
  submitBtn.textContent = '✓ Confirm & Continue';
  submitBtn.onclick = () => finish(false);
  const skipBtn = document.createElement('button');
  skipBtn.className = 'btn ghost mini';
  skipBtn.textContent = 'Skip';
  skipBtn.onclick = () => finish(true);

  actions.append(submitBtn, skipBtn);
  ctx.registerAction(actions);
  card.append(optsWrap, otherInput, actions);
  ctx.chatLog.appendChild(card);
  ctx.scrollToBottomIfPinned();
}
