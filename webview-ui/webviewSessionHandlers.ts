import { resetExpressProgress, updateExpressProgress } from './expressProgressPanel';
import { restoreSessionMessages } from './sessionRestore';
import type { HandlerCallbacks } from './webviewTypes';

export function updateCustomPipelineOptions(
  modeSelect: HTMLSelectElement,
  pipelines: Array<{ id: string; name: string; description?: string }>
): void {
  const prev = modeSelect.value;
  modeSelect.querySelector('optgroup[data-custom-pipelines]')?.remove();
  if (pipelines.length === 0) return;
  const grp = document.createElement('optgroup');
  grp.label = 'Custom Pipelines';
  grp.setAttribute('data-custom-pipelines', '1');
  for (const p of pipelines) {
    const opt = document.createElement('option');
    opt.value = `pipeline:${p.id}`;
    opt.textContent = p.name;
    if (p.description) opt.title = p.description;
    grp.appendChild(opt);
  }
  modeSelect.appendChild(grp);
  if ([...modeSelect.options].some((o) => o.value === prev)) modeSelect.value = prev;
}

export function handleRestoreSession(sess: any, cb: HandlerCallbacks): void {
  if (!sess) return;
  const { refs } = cb;
  if (sess.mode && [...refs.modeSelect.options].some((o) => o.value === sess.mode)) refs.modeSelect.value = sess.mode;
  if (sess.methodology) refs.methodologySelect.value = sess.methodology;
  cb.onResetStreamState();
  cb.toolCardEls.clear();
  const msgs = Array.isArray(sess.uiMessages) ? sess.uiMessages : [];
  cb.onSeedPromptHistory?.(msgs);
  restoreSessionMessages(refs.chatLog, msgs, cb.appendHooks, cb.onShowEmptyState, cb.onForceScroll);
}

export function handleExpressProgress(msg: any, cb: HandlerCallbacks): void {
  const { refs } = cb;
  refs.expressProgressBar.classList.remove('hidden');
  const idx = Number(msg.taskIndex || 0) + 1;
  const total = Math.max(1, Number(msg.totalTasks || 1));
  refs.epbLabel.textContent = `Task ${idx}/${total}: ${msg.title}`;
  refs.epbAttempt.textContent = `Attempt ${msg.attempt}/3`;
  refs.epbFill.style.width = `${Math.round((idx / total) * 100)}%`;
  updateExpressProgress(refs.expressProgressBar, msg);
  const banner = document.createElement('div');
  banner.className = 'express-progress';
  banner.textContent = `Task ${idx}/${total} (Attempt ${msg.attempt}/3) · ${msg.title}`;
  refs.chatLog.appendChild(banner);
  cb.cardCtx.scrollToBottomIfPinned();
}

export { resetExpressProgress };

export function handleAttentionAlert(msg: any, onForceScroll: () => void): void {
  const b = document.getElementById('attentionBanner');
  const t = document.getElementById('attentionText');
  if (!b || !t) return;
  t.textContent = String(msg.message || 'Action needed');
  b.classList.toggle('warn', msg.level === 'warn' || Boolean(msg.needsAction));
  b.classList.remove('hidden');
  const j = document.getElementById('attentionJumpBtn');
  const d = document.getElementById('attentionDismissBtn');
  if (j) j.onclick = () => { onForceScroll(); b.classList.add('hidden'); };
  if (d) d.onclick = () => b.classList.add('hidden');
}
