import { createCollapsibleToolCard, renderDiffBox } from './toolCards';
import { attachTerminalStreamControls, attachToolApprovalActions } from './toolApprovalActions';
import type { HandlerCallbacks } from './webviewHandlers';

export function handleToolStart(msg: any, cb: HandlerCallbacks) {
  const toolName = String(msg.call?.function?.name || '');
  const isTerminal = toolName === 'run_terminal';
  const card = createCollapsibleToolCard({
    toolName,
    badgeText: msg.isEscalation ? 'Escalation Required' : msg.requiresApproval ? 'Awaiting Approval' : 'Running',
    badgeClass: msg.requiresApproval ? 'warn' : 'running',
    argsText: msg.previewDiff ? undefined : (msg.call.function.arguments || '{}'),
    diff: msg.previewDiff,
    guardrailReason: msg.guardrailReason,
    isEscalation: msg.isEscalation,
    openByDefault: Boolean(msg.requiresApproval || isTerminal),
    onOpenFile: (path) => cb.appendHooks.vscode.postMessage({ type: 'openFile', path }),
  });
  card.classList.add('running');
  const badge = card.querySelector('.tool-badge') as HTMLElement | null;
  const body = card.querySelector('.tool-card-body') as HTMLElement | null;

  if (isTerminal && body) {
    attachTerminalStreamControls(body, msg.call.id, cb, Boolean(msg.requiresApproval));
  }
  if (msg.requiresApproval) {
    attachToolApprovalActions(msg, isTerminal, badge, body || card, cb);
  }

  cb.refs.chatLog.appendChild(card);
  cb.toolCardEls.set(msg.call.id, card);
  cb.cardCtx.scrollToBottomIfPinned();
}

export function handleToolOutput(msg: any, cb: HandlerCallbacks) {
  const card = cb.toolCardEls.get(msg.callId);
  if (!card) return;
  const pre = card.querySelector('.tool-stream-log') as HTMLElement | null;
  if (!pre) return;
  pre.classList.remove('hidden');
  pre.textContent = `${pre.textContent || ''}${String(msg.chunk || '')}`.slice(-6000);
  requestAnimationFrame(() => { pre.scrollTop = pre.scrollHeight; });
  cb.cardCtx.scrollToBottomIfPinned();
}

export function handleToolFinish(msg: any, cb: HandlerCallbacks) {
  const card = cb.toolCardEls.get(msg.callId);
  if (!card) return;
  card.classList.remove('running');
  card.open = false;
  card.querySelector('.term-kill-btn')?.remove();
  const badge = card.querySelector('.tool-badge');
  if (badge) { badge.textContent = '✓ Done'; badge.className = 'tool-badge done'; }
  const body = card.querySelector('.tool-card-body') || card;
  const streamPre = card.querySelector('.tool-stream-log') as HTMLElement | null;
  const hasStreamed = Boolean(streamPre && streamPre.textContent && streamPre.textContent.trim().length > 0);
  if (msg.diff && !card.querySelector('.diff-box')) {
    body.appendChild(renderDiffBox(msg.diff, (path) => cb.appendHooks.vscode.postMessage({ type: 'openFile', path })));
    return;
  }
  if (!msg.diff && !hasStreamed) {
    const status = document.createElement('div');
    status.className = 'tool-args';
    status.textContent = String(msg.result).slice(0, 260);
    body.appendChild(status);
  }
}
