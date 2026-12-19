import { applyCollapsedState, createCollapseButton, createCollapseState } from './collapsibleCard';
import { ChangedFileEntry, VsCodeApi } from './types';

const cftCollapse = createCollapseState(false);

function mkBtn(cls: string, text: string, onclick: () => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = cls;
  b.textContent = text;
  b.onclick = onclick;
  return b;
}

export function renderChangedFilesTray(
  tray: HTMLElement,
  files: ChangedFileEntry[],
  vscode: VsCodeApi
) {
  if (!files || files.length === 0) {
    tray.classList.add('hidden');
    applyCollapsedState(tray, false);
    tray.innerHTML = '';
    return;
  }

  const collapsed = cftCollapse.isCollapsed();
  tray.classList.remove('hidden');
  applyCollapsedState(tray, collapsed);
  tray.innerHTML = '';

  const totalAdded = files.reduce((s, f) => s + (f.added || 0), 0);
  const totalRemoved = files.reduce((s, f) => s + (f.removed || 0), 0);
  const toggleCollapse = () => { cftCollapse.toggle(); renderChangedFilesTray(tray, files, vscode); };

  const header = document.createElement('div');
  header.className = 'cft-header';

  const toggleBtn = document.createElement('button');
  toggleBtn.type = 'button';
  toggleBtn.className = 'cft-toggle';
  toggleBtn.setAttribute('aria-expanded', String(!collapsed));
  toggleBtn.title = collapsed ? 'Expand changed files' : 'Collapse changed files';
  toggleBtn.innerHTML = `<span class="cft-chevron">${collapsed ? '▸' : '▾'}</span><span>${files.length} file${files.length > 1 ? 's' : ''} changed</span><span class="diff-plus">+${totalAdded}</span><span class="diff-minus">-${totalRemoved}</span>`;
  toggleBtn.onclick = toggleCollapse;

  const bulkActions = document.createElement('div');
  bulkActions.className = 'cft-actions';
  bulkActions.append(
    mkBtn('btn primary mini', 'Accept All', () => vscode.postMessage({ type: 'keepAllChangedFiles' })),
    mkBtn('btn secondary mini', 'Revert All', () => vscode.postMessage({ type: 'undoAllChangedFiles' })),
    createCollapseButton(collapsed, toggleCollapse, 'cft-collapse-btn')
  );
  header.append(toggleBtn, bulkActions);
  tray.appendChild(header);

  if (collapsed) return;

  const list = document.createElement('div');
  list.className = 'cft-list';
  for (const f of files) {
    const row = document.createElement('div');
    row.className = 'cft-row';

    const badge = document.createElement('span');
    badge.className = `cft-badge ${f.existed ? 'mod' : 'new'}`;
    badge.textContent = f.existed ? 'M' : 'A';

    const stats = document.createElement('span');
    stats.className = 'cft-stats';
    stats.innerHTML = `<span class="diff-plus">+${f.added}</span><span class="diff-minus">-${f.removed}</span>`;

    row.append(
      badge,
      mkBtn('cft-file-btn', f.filePath, () => vscode.postMessage({ type: 'diffChangedFile', filePath: f.filePath })),
      stats,
      mkBtn('btn icon-sm keep', '✓', () => vscode.postMessage({ type: 'keepChangedFile', filePath: f.filePath })),
      mkBtn('btn icon-sm undo', '↺', () => vscode.postMessage({ type: 'undoChangedFile', filePath: f.filePath }))
    );
    list.appendChild(row);
  }
  tray.appendChild(list);
}
