import { createCollapsibleToolCard, renderDiffBox } from './toolCards';
import type { HandlerCallbacks } from './webviewHandlers';

function parseTerminalCommand(rawArgs: string): string {
  try {
    const parsed = JSON.parse(rawArgs || '{}') as { command?: unknown };
    return typeof parsed.command === 'string' ? parsed.command : '';
  } catch {
    return '';
  }
}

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
    const streamPre = document.createElement('pre');
    streamPre.className = 'tool-stream-log hidden';
    body.appendChild(streamPre);

    const killBtn = document.createElement('button');
    killBtn.type = 'button';
    killBtn.className = 'btn secondary mini term-kill-btn';
    killBtn.textContent = '■ Stop Process';
    killBtn.onclick = () => {
      killBtn.disabled = true;
      killBtn.textContent = 'Stopping...';
      cb.appendHooks.vscode.postMessage({ type: 'killTerminal', callId: msg.call.id });
    };
    body.appendChild(killBtn);
  }

  if (msg.requiresApproval) {
    const actions = document.createElement('div');
    actions.className = 'tool-actions';
    const approve = document.createElement('button');
    approve.className = 'btn primary mini';
    approve.textContent = '✓ Approve';
    const reject = document.createElement('button');
    reject.className = 'btn secondary mini';
    reject.textContent = '✕ Reject';

    approve.onclick = () => {
      actions.remove();
      if (badge) { badge.textContent = 'Approved'; badge.className = 'tool-badge done'; }
      cb.appendHooks.vscode.postMessage({ type: 'approvalResponse', callId: msg.call.id, approved: true });
    };
    reject.onclick = () => {
      actions.remove();
      if (badge) { badge.textContent = 'Rejected'; badge.className = 'tool-badge'; }
      cb.appendHooks.vscode.postMessage({ type: 'approvalResponse', callId: msg.call.id, approved: false });
    };
    actions.append(approve);

    if (isTerminal && !msg.isEscalation) {
      const cmd = parseTerminalCommand(msg.call.function.arguments || '{}');
      const alwaysBtn = document.createElement('button');
      alwaysBtn.className = 'btn secondary mini';
      alwaysBtn.textContent = '✓ Always Allow';
      alwaysBtn.onclick = () => {
        actions.remove();
        if (badge) { badge.textContent = 'Always Allowed'; badge.className = 'tool-badge done'; }
        cb.appendHooks.vscode.postMessage({ type: 'approvalResponse', callId: msg.call.id, approved: true, alwaysAllow: true, command: cmd });
      };
      actions.append(alwaysBtn);
    }

    actions.append(reject);
    cb.cardCtx.registerAction(actions);
    (body || card).appendChild(actions);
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
  } else if (!msg.diff && !hasStreamed) {
    const status = document.createElement('div');
    status.className = 'tool-args';
    status.textContent = String(msg.result).slice(0, 260);
    body.appendChild(status);
  }
}
