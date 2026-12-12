export interface DiffSummaryItem {
  filePath: string;
  added: number;
  removed: number;
  previewLines: Array<{ type: 'add' | 'del' | 'ctx'; text: string }>;
}

export function renderDiffBox(
  diff: DiffSummaryItem,
  onOpenFile: (path: string) => void
): HTMLDivElement {
  const box = document.createElement('div');
  box.className = 'diff-box';

  const header = document.createElement('div');
  header.className = 'diff-header';

  const fileBtn = document.createElement('button');
  fileBtn.className = 'btn ghost mini';
  fileBtn.textContent = diff.filePath;
  fileBtn.title = 'Open file in editor';
  fileBtn.onclick = () => onOpenFile(diff.filePath);

  const counts = document.createElement('div');
  counts.className = 'diff-counts';
  counts.innerHTML = `<span class="diff-plus">+${diff.added}</span><span class="diff-minus">-${diff.removed}</span>`;

  header.append(fileBtn, counts);
  box.appendChild(header);

  for (const line of diff.previewLines) {
    const row = document.createElement('div');
    row.className = `diff-line ${line.type}`;
    const prefix = line.type === 'add' ? '+ ' : line.type === 'del' ? '- ' : '  ';
    row.textContent = `${prefix}${line.text}`;
    box.appendChild(row);
  }

  return box;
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
    if (opts.argsText) {
      const argsDiv = document.createElement('div');
      argsDiv.className = 'tool-args';
      argsDiv.textContent = opts.argsText;
      body.appendChild(argsDiv);
    }
    if (opts.resultText) {
      const resDiv = document.createElement('div');
      resDiv.className = 'tool-args';
      resDiv.textContent = opts.resultText.slice(0, 260);
      body.appendChild(resDiv);
    }
  }

  card.appendChild(body);
  return card;
}

export function collapseOlderToolCards(chatLog: HTMLElement): void {
  const openTools = chatLog.querySelectorAll<HTMLDetailsElement>('details.tool-card[open]');
  openTools.forEach((el) => {
    if (!el.classList.contains('running')) {
      el.open = false;
    }
  });
  const openThinks = chatLog.querySelectorAll<HTMLDetailsElement>('details.think-card[open]');
  openThinks.forEach((el) => {
    el.open = false;
  });

  // Group 2+ consecutive finished tool-cards before the latest user message into one collapsible box
  const children = Array.from(chatLog.children);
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

  for (const child of children) {
    if (
      child instanceof HTMLDetailsElement &&
      child.classList.contains('tool-card') &&
      !child.classList.contains('running')
    ) {
      run.push(child);
    } else {
      flushRun();
    }
  }
  flushRun();
}
