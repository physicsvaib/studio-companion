import { ChangedFileEntry, VsCodeApi } from './types';

let cftExpanded = true;

export function renderChangedFilesTray(
  tray: HTMLElement,
  files: ChangedFileEntry[],
  vscode: VsCodeApi
) {
  if (!files || files.length === 0) {
    tray.classList.add('hidden');
    tray.innerHTML = '';
    return;
  }

  tray.classList.remove('hidden');
  tray.innerHTML = '';

  const totalAdded = files.reduce((s, f) => s + (f.added || 0), 0);
  const totalRemoved = files.reduce((s, f) => s + (f.removed || 0), 0);

  const header = document.createElement('div');
  header.className = 'cft-header';

  const toggleBtn = document.createElement('button');
  toggleBtn.type = 'button';
  toggleBtn.className = 'cft-toggle';
  toggleBtn.title = cftExpanded ? 'Collapse changed files' : 'Expand changed files';
  toggleBtn.innerHTML = `<span class="cft-chevron">${cftExpanded ? '▾' : '▸'}</span><span>${files.length} file${files.length > 1 ? 's' : ''} changed</span><span class="diff-plus">+${totalAdded}</span><span class="diff-minus">-${totalRemoved}</span>`;
  toggleBtn.onclick = () => {
    cftExpanded = !cftExpanded;
    renderChangedFilesTray(tray, files, vscode);
  };
  header.appendChild(toggleBtn);

  const bulkActions = document.createElement('div');
  bulkActions.className = 'cft-actions';

  const acceptAllBtn = document.createElement('button');
  acceptAllBtn.type = 'button';
  acceptAllBtn.className = 'btn primary mini';
  acceptAllBtn.textContent = 'Accept All';
  acceptAllBtn.onclick = () => vscode.postMessage({ type: 'keepAllChangedFiles' });

  const declineAllBtn = document.createElement('button');
  declineAllBtn.type = 'button';
  declineAllBtn.className = 'btn secondary mini';
  declineAllBtn.textContent = 'Revert All';
  declineAllBtn.onclick = () => vscode.postMessage({ type: 'undoAllChangedFiles' });

  bulkActions.append(acceptAllBtn, declineAllBtn);
  header.appendChild(bulkActions);
  tray.appendChild(header);

  if (!cftExpanded) return;

  const list = document.createElement('div');
  list.className = 'cft-list';
  for (const f of files) {
    const row = document.createElement('div');
    row.className = 'cft-row';

    const badge = document.createElement('span');
    badge.className = `cft-badge ${f.existed ? 'mod' : 'new'}`;
    badge.textContent = f.existed ? 'M' : 'A';

    const nameBtn = document.createElement('button');
    nameBtn.type = 'button';
    nameBtn.className = 'cft-file-btn';
    nameBtn.textContent = f.filePath;
    nameBtn.onclick = () => vscode.postMessage({ type: 'diffChangedFile', filePath: f.filePath });

    const stats = document.createElement('span');
    stats.className = 'cft-stats';
    stats.innerHTML = `<span class="diff-plus">+${f.added}</span><span class="diff-minus">-${f.removed}</span>`;

    const acceptBtn = document.createElement('button');
    acceptBtn.type = 'button';
    acceptBtn.className = 'btn icon-sm keep';
    acceptBtn.textContent = '✓';
    acceptBtn.onclick = () => vscode.postMessage({ type: 'keepChangedFile', filePath: f.filePath });

    const declineBtn = document.createElement('button');
    declineBtn.type = 'button';
    declineBtn.className = 'btn icon-sm undo';
    declineBtn.textContent = '↺';
    declineBtn.onclick = () => vscode.postMessage({ type: 'undoChangedFile', filePath: f.filePath });

    row.append(badge, nameBtn, stats, acceptBtn, declineBtn);
    list.appendChild(row);
  }
  tray.appendChild(list);
}
