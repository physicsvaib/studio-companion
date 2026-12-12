import { FileChip, ImageChip, SelectionAttachment, VsCodeApi, formatK } from './types';

export interface ChipsState {
  activeFileChip: FileChip | null;
  includeActiveFile: boolean;
  manualFiles: FileChip[];
  pendingSelection: SelectionAttachment | null;
  attachedImages: ImageChip[];
}

export function renderChips(
  chipsRow: HTMLElement,
  state: ChipsState,
  vscode: VsCodeApi,
  onClearSelection: () => void
) {
  chipsRow.innerHTML = '';

  if (state.activeFileChip) {
    const chip = document.createElement('div');
    chip.className = `ctx-chip ${state.includeActiveFile ? 'active-on' : 'active-off'}`;
    chip.title = state.includeActiveFile
      ? 'Active open file included automatically (click to toggle off)'
      : 'Active open file excluded (click to include)';
    const label = document.createElement('span');
    label.textContent = `${state.includeActiveFile ? '●' : '○'} ${state.activeFileChip.filePath}`;
    chip.onclick = () => {
      vscode.postMessage({ type: 'toggleActiveFile', enabled: !state.includeActiveFile });
    };
    chip.appendChild(label);
    chipsRow.appendChild(chip);
  }

  for (const f of state.manualFiles) {
    const chip = document.createElement('div');
    chip.className = 'ctx-chip active-on';
    const label = document.createElement('span');
    label.textContent = `${f.filePath} (~${formatK(f.estimatedTokens)}t)`;
    const rm = document.createElement('button');
    rm.className = 'ctx-chip-remove';
    rm.textContent = '×';
    rm.onclick = (e) => {
      e.stopPropagation();
      vscode.postMessage({ type: 'removeFile', id: f.id });
    };
    chip.append(label, rm);
    chipsRow.appendChild(chip);
  }

  if (state.pendingSelection) {
    const chip = document.createElement('div');
    chip.className = 'ctx-chip active-on';
    const label = document.createElement('span');
    label.textContent = `${state.pendingSelection.filePath}:${state.pendingSelection.startLine}-${state.pendingSelection.endLine}`;
    const rm = document.createElement('button');
    rm.className = 'ctx-chip-remove';
    rm.textContent = '×';
    rm.onclick = (e) => {
      e.stopPropagation();
      onClearSelection();
    };
    chip.append(label, rm);
    chipsRow.appendChild(chip);
  }

  for (const img of state.attachedImages) {
    const chip = document.createElement('div');
    chip.className = 'ctx-chip active-on';
    const thumb = document.createElement('img');
    thumb.className = 'ctx-chip-thumb';
    thumb.src = img.dataUrl;
    thumb.alt = img.name;
    const label = document.createElement('span');
    label.textContent = `${img.name} (~${formatK(img.estimatedTokens)}t)`;
    const rm = document.createElement('button');
    rm.className = 'ctx-chip-remove';
    rm.textContent = '×';
    rm.onclick = (e) => {
      e.stopPropagation();
      vscode.postMessage({ type: 'removeImage', id: img.id });
    };
    chip.append(thumb, label, rm);
    chipsRow.appendChild(chip);
  }
}
