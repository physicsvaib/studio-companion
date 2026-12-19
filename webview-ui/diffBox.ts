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
