import { formatK } from './types';
import type { CardContext } from './expressCards';

export function renderCompactedCard(r: any, chatLog: HTMLElement) {
  const card = document.createElement('details');
  card.className = 'compact-card';
  const summary = document.createElement('summary');
  summary.textContent = `Conversation Compacted (${r.compactedMessages} msgs · ${formatK(r.tokensBefore)} → ${formatK(r.tokensAfter)} tokens)`;
  card.appendChild(summary);

  const ul = document.createElement('ul');
  ul.className = 'compact-lines';
  for (const line of r.summary_lines || []) {
    const li = document.createElement('li');
    li.textContent = line;
    ul.appendChild(li);
  }
  card.appendChild(ul);

  const tags = document.createElement('div');
  tags.className = 'entity-tags';
  const allEntities = [
    ...(r.entities?.files || []),
    ...(r.entities?.symbols || []),
    ...(r.entities?.decisions || []),
  ].slice(0, 12);
  for (const ent of allEntities) {
    const span = document.createElement('span');
    span.className = 'entity-tag';
    span.textContent = ent;
    tags.appendChild(span);
  }
  card.appendChild(tags);
  chatLog.appendChild(card);
}

export function renderTurnCompleteCard(msg: any, ctx: CardContext) {
  const wrap = document.createElement('div');
  wrap.className = 'turn-complete-card';
  const title = document.createElement('div');
  title.className = 'turn-complete-title';
  title.textContent = msg.summary || 'Step completed.';
  const nextRow = document.createElement('div');
  nextRow.className = 'empty-actions';

  const touched = Array.isArray(msg.touchedFiles) ? (msg.touchedFiles as string[]) : [];
  const nextSteps: Array<{ label: string; action: () => void }> = [];
  if (msg.hitMaxSteps || /\/continue|resume\s+fixing|failed\s+after/i.test(String(msg.summary || ''))) {
    nextSteps.push({
      label: msg.hitMaxSteps ? `▶ Continue (+${msg.maxStepsLimit || 12} steps)` : '▶ Continue (/continue)',
      action: () => {
        ctx.prefillAndFocus(msg.hitMaxSteps ? 'Continue from where you stopped and finish the remaining steps.' : '/continue');
        document.getElementById('sendBtn')?.click();
      },
    });
  }
  const errSnippet = String(msg.summary || '').replace(/\s+/g, ' ').trim().slice(0, 220);
  nextSteps.push(
    { label: 'Search Online & Fix', action: () => { ctx.prefillAndFocus(errSnippet ? `Search online using web_search for this issue and fix it: ${errSnippet}` : 'Search online using web_search for the latest error and fix it.'); document.getElementById('sendBtn')?.click(); } },
    { label: 'Run tests', action: () => ctx.prefillAndFocus('Run the project tests and verify everything passes.') },
    { label: 'Review & refine', action: () => ctx.prefillAndFocus('Review the recent changes for any edge cases or missing details.') }
  );
  if (touched.length > 0) {
    nextSteps.push({
      label: 'View Diff',
      action: () => ctx.vscode.postMessage({ type: 'diffChangedFile', filePath: touched[0] }),
    });
  }
  if (msg.hasGitBranch && touched.length > 0) {
    nextSteps.push({ label: '↑ Commit & Push (/push)', action: ctx.triggerPush });
  }
  if (msg.turnId && touched.length > 0) {
    nextSteps.push({
      label: '↺ Rollback Turn',
      action: () => ctx.vscode.postMessage({ type: 'revertTurn', turnId: msg.turnId }),
    });
  }
  for (const s of nextSteps) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'quick-pill';
    btn.textContent = s.label;
    btn.onclick = s.action;
    nextRow.appendChild(btn);
  }
  wrap.append(title, nextRow);
  ctx.chatLog.appendChild(wrap);
  ctx.scrollToBottomIfPinned();
}
