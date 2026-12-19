import type { HandlerCallbacks } from './webviewHandlers';

function parseTerminalCommand(rawArgs: string): string {
  try {
    const parsed = JSON.parse(rawArgs || '{}') as { command?: unknown };
    return typeof parsed.command === 'string' ? parsed.command : '';
  } catch {
    return '';
  }
}

export function attachTerminalStreamControls(body: HTMLElement, callId: string, cb: HandlerCallbacks, hidden = false): void {
  const streamPre = document.createElement('pre');
  streamPre.className = 'tool-stream-log hidden';
  body.appendChild(streamPre);

  const killBtn = document.createElement('button');
  killBtn.type = 'button';
  killBtn.className = hidden ? 'btn secondary mini term-kill-btn hidden' : 'btn secondary mini term-kill-btn';
  killBtn.textContent = '■ Stop Process';
  killBtn.onclick = () => {
    killBtn.disabled = true;
    killBtn.textContent = 'Stopping...';
    cb.appendHooks.vscode.postMessage({ type: 'killTerminal', callId });
  };
  body.appendChild(killBtn);
}

export function attachToolApprovalActions(
  msg: any,
  isTerminal: boolean,
  badge: HTMLElement | null,
  container: HTMLElement,
  cb: HandlerCallbacks
): void {
  const actions = document.createElement('div');
  actions.className = 'tool-actions';
  const approve = document.createElement('button');
  approve.className = 'btn primary mini';
  approve.textContent = '✓ Approve';
  const reject = document.createElement('button');
  reject.className = 'btn secondary mini';
  reject.textContent = '✕ Reject';
  const revealKill = () => container.querySelector('.term-kill-btn')?.classList.remove('hidden');

  approve.onclick = () => {
    actions.remove();
    revealKill();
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
      revealKill();
      if (badge) { badge.textContent = 'Always Allowed'; badge.className = 'tool-badge done'; }
      cb.appendHooks.vscode.postMessage({ type: 'approvalResponse', callId: msg.call.id, approved: true, alwaysAllow: true, command: cmd });
    };
    actions.append(alwaysBtn);
  }

  actions.append(reject);
  cb.cardCtx.registerAction(actions);
  container.appendChild(actions);
}
