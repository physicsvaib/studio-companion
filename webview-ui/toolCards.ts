import { DiffSummaryItem, renderDiffBox } from './diffBox';

export type { DiffSummaryItem };
export { renderDiffBox };

function createTextBlock(text: string): HTMLDivElement {
  const div = document.createElement('div');
  div.className = 'tool-args';
  div.textContent = text;
  return div;
}

export function createCollapsibleToolCard(opts: {
  toolName: string;
  badgeText: string;
  badgeClass: string;
  argsText?: string;
  resultText?: string;
  diff?: DiffSummaryItem;
  guardrailReason?: string;
  isEscalation?: boolean;
  openByDefault?: boolean;
  onOpenFile: (path: string) => void;
}): HTMLDetailsElement {
  const card = document.createElement('details');
  card.className = 'tool-card';
  if (opts.openByDefault) card.open = true;

  const summary = document.createElement('summary');
  summary.className = 'tool-header-row';
  const title = document.createElement('span');
  title.className = 'tool-header';
  title.textContent = opts.toolName;
  const badge = document.createElement('span');
  badge.className = `tool-badge ${opts.badgeClass}`;
  badge.textContent = opts.badgeText;
  summary.append(title, badge);
  card.appendChild(summary);

  const body = document.createElement('div');
  body.className = 'tool-card-body';

  if (opts.guardrailReason) {
    const guardBanner = document.createElement('div');
    guardBanner.className = `guardrail-banner ${opts.isEscalation ? 'escalation' : ''}`;
    guardBanner.textContent = `Guardrail: ${opts.guardrailReason}`;
    body.appendChild(guardBanner);
  }

  if (opts.diff) {
    body.appendChild(renderDiffBox(opts.diff, opts.onOpenFile));
  } else {
    if (opts.argsText) body.appendChild(createTextBlock(opts.argsText));
    if (opts.resultText) body.appendChild(createTextBlock(opts.resultText.slice(0, 260)));
  }

  card.appendChild(body);
  return card;
}

export function collapseOlderToolCards(chatLog: HTMLElement): void {
  chatLog.querySelectorAll<HTMLDetailsElement>('details.tool-card[open]').forEach((el) => {
    if (!el.classList.contains('running')) el.open = false;
  });
  chatLog.querySelectorAll<HTMLDetailsElement>('details.think-card[open]').forEach((el) => {
    el.open = false;
  });

  let run: HTMLDetailsElement[] = [];
  const flushRun = () => {
    if (run.length >= 2) {
      const group = document.createElement('details');
      group.className = 'older-tools-group';
      const summary = document.createElement('summary');
      summary.textContent = `Tool & command history (${run.length} calls)`;
      group.appendChild(summary);
      run[0].parentElement?.insertBefore(group, run[0]);
      for (const item of run) {
        item.open = false;
        group.appendChild(item);
      }
    }
    run = [];
  };

  for (const child of Array.from(chatLog.children)) {
    if (child instanceof HTMLDetailsElement && child.classList.contains('tool-card') && !child.classList.contains('running')) {
      run.push(child);
      continue;
    }
    flushRun();
  }
  flushRun();
}
