declare function acquireVsCodeApi(): {
  postMessage(msg: unknown): void;
};

type AgentMode = 'manual' | 'auto' | 'readonly' | 'express';

interface ModelItem {
  id: string;
  state: 'loaded' | 'not-loaded';
  instance_id?: string;
  active_context_length?: number | null;
  max_context_length?: number | null;
}

interface SelectionAttachment {
  filePath: string;
  languageId: string;
  startLine: number;
  endLine: number;
  text: string;
}

interface FileChip {
  id: string;
  filePath: string;
  estimatedTokens: number;
}

interface ImageChip {
  id: string;
  name: string;
  dataUrl: string;
  estimatedTokens: number;
}

interface DiffSummary {
  filePath: string;
  added: number;
  removed: number;
  previewLines: Array<{ type: 'add' | 'del' | 'ctx'; text: string }>;
}

interface ChangedFileEntry {
  filePath: string;
  added: number;
  removed: number;
  existed: boolean;
  status: 'pending' | 'kept';
}

const vscode = acquireVsCodeApi();

window.addEventListener('error', (ev) => {
  vscode.postMessage({
    type: 'webviewError',
    message: ev.message || 'Uncaught webview error',
    stack: ev.error?.stack || `${ev.filename || ''}:${ev.lineno || 0}:${ev.colno || 0}`,
  });
});

window.addEventListener('unhandledrejection', (ev) => {
  const reason = ev.reason;
  vscode.postMessage({
    type: 'webviewError',
    message: reason instanceof Error ? reason.message : String(reason || 'Unhandled promise rejection'),
    stack: reason instanceof Error ? reason.stack : undefined,
  });
});

const dropOverlay = document.getElementById('dropOverlay') as HTMLDivElement;
const modelSelect = document.getElementById('modelSelect') as HTMLSelectElement;
const statusDot = document.getElementById('statusDot') as HTMLSpanElement;
const loadBtn = document.getElementById('loadBtn') as HTMLButtonElement;
const refreshBtn = document.getElementById('refreshBtn') as HTMLButtonElement;
const modeSelect = document.getElementById('modeSelect') as HTMLSelectElement;
const methodologySelect = document.getElementById('methodologySelect') as HTMLSelectElement;
const themeSelect = document.getElementById('themeSelect') as HTMLSelectElement;
const chatLog = document.getElementById('chatLog') as HTMLElement;
const liveStatus = document.getElementById('liveStatus') as HTMLDivElement;
const livePhase = document.getElementById('livePhase') as HTMLSpanElement;
const liveStatusText = document.getElementById('liveStatusText') as HTMLSpanElement;
const liveTimer = document.getElementById('liveTimer') as HTMLSpanElement;
const expressProgressBar = document.getElementById('expressProgressBar') as HTMLDivElement;
const epbLabel = document.getElementById('epbLabel') as HTMLSpanElement;
const epbAttempt = document.getElementById('epbAttempt') as HTMLSpanElement;
const epbFill = document.getElementById('epbFill') as HTMLDivElement;
const changedFilesTray = document.getElementById('changedFilesTray') as HTMLDivElement;
const planEditBanner = document.getElementById('planEditBanner') as HTMLDivElement;
const cancelPlanEditBtn = document.getElementById('cancelPlanEditBtn') as HTMLButtonElement;
const atMenu = document.getElementById('atMenu') as HTMLDivElement;
const chipsRow = document.getElementById('chipsRow') as HTMLDivElement;
const promptInput = document.getElementById('promptInput') as HTMLTextAreaElement;
const micBtn = document.getElementById('micBtn') as HTMLButtonElement;
const sendBtn = document.getElementById('sendBtn') as HTMLButtonElement;
const pickFilesBtn = document.getElementById('pickFilesBtn') as HTMLButtonElement;
const attachBtn = document.getElementById('attachBtn') as HTMLButtonElement;
const sessionsBtn = document.getElementById('sessionsBtn') as HTMLButtonElement;
const clearChatBtn = document.getElementById('clearChatBtn') as HTMLButtonElement;
const contextMeterBtn = document.getElementById('contextMeterBtn') as HTMLButtonElement;
const meterFill = document.getElementById('meterFill') as HTMLSpanElement;
const meterLabel = document.getElementById('meterLabel') as HTMLSpanElement;
const contextPopover = document.getElementById('contextPopover') as HTMLDivElement;
const contextBreakdown = document.getElementById('contextBreakdown') as HTMLDivElement;
const editContextLimitBtn = document.getElementById('editContextLimitBtn') as HTMLButtonElement;
const compactNowBtn = document.getElementById('compactNowBtn') as HTMLButtonElement;

const SEND_ICON =
  '<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M1.5 1.5l13 6.5-13 6.5 2-5.5 6-1-6-1-2-5.5z"/></svg>';
const STOP_ICON =
  '<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><rect x="3.5" y="3.5" width="9" height="9" rx="1.5"/></svg>';

const DEFAULT_PLACEHOLDER = 'Ask anything, @file to attach, #persona to summon, or /compact...';

let models: ModelItem[] = [];
let generating = false;
let timerInterval: number | null = null;
let generationStartedAt = 0;

let currentThinkEl: HTMLDetailsElement | null = null;
let currentThinkBody: HTMLDivElement | null = null;
let currentAssistantEl: HTMLDivElement | null = null;
let currentAssistantRaw = '';

let pendingSelection: SelectionAttachment | null = null;
let activeFileChip: FileChip | null = null;
let includeActiveFile = true;
let manualFiles: FileChip[] = [];
let attachedImages: ImageChip[] = [];
interface PersonaItem { id: string; name: string; description: string; }
interface SlashItem { cmd: string; description: string; }
const SLASH_COMMANDS: SlashItem[] = [
  { cmd: '/clear', description: 'Reset chat, attachments & scratchpad' },
  { cmd: '/compact', description: 'Summarize & compact conversation' },
  { cmd: '/persona ', description: 'Pin sticky #persona (or /persona off)' },
  { cmd: '/theme ', description: 'Switch theme (cyberpunk, aurora, sunset, oceanic, synthwave, default)' },
  { cmd: '/ruleset', description: 'Open .studio_companion/config/ruleset.md' },
  { cmd: '/export', description: 'Export chat transcript to Markdown' },
];
let workspaceFiles: string[] = [];
let personas: PersonaItem[] = [];
let atMenuMode: 'at' | 'hash' | 'slash' | null = null;
let atMatches: string[] = [];
let hashMatches: PersonaItem[] = [];
let slashMatches: SlashItem[] = [];
let atSelectedIndex = 0;
let atTokenRange: { start: number; end: number } | null = null;
let activePlanCardActions: HTMLElement | null = null;
const toolCardEls = new Map<string, HTMLDivElement>();

function formatK(n: number): string {
  return n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n);
}

function setPlanEditMode(enabled: boolean) {
  if (enabled) {
    planEditBanner.classList.remove('hidden');
    promptInput.placeholder = 'What should I add, remove, or change in this plan?';
    promptInput.focus();
  } else {
    planEditBanner.classList.add('hidden');
    promptInput.placeholder = DEFAULT_PLACEHOLDER;
  }
}

cancelPlanEditBtn.addEventListener('click', () => setPlanEditMode(false));

function startTimer(phase = 'WORKING') {
  generationStartedAt = Date.now();
  livePhase.textContent = phase;
  liveStatus.classList.remove('hidden');
  if (timerInterval !== null) clearInterval(timerInterval);
  timerInterval = window.setInterval(() => {
    const secs = ((Date.now() - generationStartedAt) / 1000).toFixed(1);
    liveTimer.textContent = `${secs}s`;
  }, 100);
}

function stopTimer() {
  if (timerInterval !== null) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
  liveStatus.classList.add('hidden');
}

function updateModelControls() {
  const selected = models.find((m) => m.id === modelSelect.value);
  const loaded = selected?.state === 'loaded';
  statusDot.className = `dot ${loaded ? 'loaded' : 'unloaded'}`;
  loadBtn.textContent = loaded ? 'Unload' : 'Load';
  loadBtn.disabled = !selected;
}

function renderChips() {
  chipsRow.innerHTML = '';

  if (activeFileChip) {
    const chip = document.createElement('div');
    chip.className = `ctx-chip ${includeActiveFile ? 'active-on' : 'active-off'}`;
    chip.title = includeActiveFile
      ? 'Active open file included automatically (click to toggle off)'
      : 'Active open file excluded (click to include)';
    const label = document.createElement('span');
    label.textContent = `${includeActiveFile ? '●' : '○'} ${activeFileChip.filePath}`;
    chip.onclick = () => {
      vscode.postMessage({ type: 'toggleActiveFile', enabled: !includeActiveFile });
    };
    chip.appendChild(label);
    chipsRow.appendChild(chip);
  }

  for (const f of manualFiles) {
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

  if (pendingSelection) {
    const chip = document.createElement('div');
    chip.className = 'ctx-chip active-on';
    const label = document.createElement('span');
    label.textContent = `${pendingSelection.filePath}:${pendingSelection.startLine}-${pendingSelection.endLine}`;
    const rm = document.createElement('button');
    rm.className = 'ctx-chip-remove';
    rm.textContent = '×';
    rm.onclick = (e) => {
      e.stopPropagation();
      pendingSelection = null;
      renderChips();
    };
    chip.append(label, rm);
    chipsRow.appendChild(chip);
  }

  for (const img of attachedImages) {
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

let cftExpanded = true;

function renderChangedFilesTray(files: ChangedFileEntry[], _isExpress: boolean) {
  if (!files || files.length === 0) {
    changedFilesTray.classList.add('hidden');
    changedFilesTray.innerHTML = '';
    return;
  }

  changedFilesTray.classList.remove('hidden');
  changedFilesTray.innerHTML = '';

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
    renderChangedFilesTray(files, _isExpress);
  };
  header.appendChild(toggleBtn);

  const bulkActions = document.createElement('div');
  bulkActions.className = 'cft-actions';

  const acceptAllBtn = document.createElement('button');
  acceptAllBtn.type = 'button';
  acceptAllBtn.className = 'btn primary mini';
  acceptAllBtn.textContent = 'Accept All';
  acceptAllBtn.title = 'Accept and keep all pending changes';
  acceptAllBtn.onclick = () => vscode.postMessage({ type: 'keepAllChangedFiles' });

  const declineAllBtn = document.createElement('button');
  declineAllBtn.type = 'button';
  declineAllBtn.className = 'btn secondary mini';
  declineAllBtn.textContent = 'Revert All';
  declineAllBtn.title = 'Revert (reset) all pending changes';
  declineAllBtn.onclick = () => vscode.postMessage({ type: 'undoAllChangedFiles' });

  bulkActions.append(acceptAllBtn, declineAllBtn);
  header.appendChild(bulkActions);
  changedFilesTray.appendChild(header);

  if (!cftExpanded) {
    return;
  }

  const list = document.createElement('div');
  list.className = 'cft-list';

  for (const f of files) {
    const row = document.createElement('div');
    row.className = 'cft-row';

    const badge = document.createElement('span');
    badge.className = `cft-badge ${f.existed ? 'mod' : 'new'}`;
    badge.textContent = f.existed ? 'M' : 'A';
    badge.title = f.existed ? 'Modified' : 'Added';

    const nameBtn = document.createElement('button');
    nameBtn.type = 'button';
    nameBtn.className = 'cft-file-btn';
    nameBtn.textContent = f.filePath;
    nameBtn.title = 'Click to view diff';
    nameBtn.onclick = () => vscode.postMessage({ type: 'diffChangedFile', filePath: f.filePath });

    const stats = document.createElement('span');
    stats.className = 'cft-stats';
    stats.innerHTML = `<span class="diff-plus">+${f.added}</span><span class="diff-minus">-${f.removed}</span>`;

    const acceptBtn = document.createElement('button');
    acceptBtn.type = 'button';
    acceptBtn.className = 'btn icon-sm keep';
    acceptBtn.textContent = '✓';
    acceptBtn.title = 'Accept changes';
    acceptBtn.onclick = () => vscode.postMessage({ type: 'keepChangedFile', filePath: f.filePath });

    const declineBtn = document.createElement('button');
    declineBtn.type = 'button';
    declineBtn.className = 'btn icon-sm undo';
    declineBtn.textContent = '↺';
    declineBtn.title = 'Revert (reset) this file';
    declineBtn.onclick = () => vscode.postMessage({ type: 'undoChangedFile', filePath: f.filePath });

    row.append(badge, nameBtn, stats, acceptBtn, declineBtn);
    list.appendChild(row);
  }

  changedFilesTray.appendChild(list);
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function formatInline(text: string): string {
  return escapeHtml(text)
    .replace(/`([^`]+)`/g, '<code class="inline-code">$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
}

function parseMarkdownBlock(md: string): HTMLElement {
  const container = document.createElement('div');
  container.className = 'md-body';
  const lines = md.split('\n');
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    if (/^([-*_]){3,}$/.test(trimmed)) {
      container.appendChild(document.createElement('hr'));
      i++;
      continue;
    }

    const hMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (hMatch) {
      const h = document.createElement(`h${hMatch[1].length}`);
      h.innerHTML = formatInline(hMatch[2]);
      container.appendChild(h);
      i++;
      continue;
    }

    if (trimmed.startsWith('|') && i + 1 < lines.length && /^\|?[\s:|-]+\|/.test(lines[i + 1].trim())) {
      const parseRow = (rowStr: string) =>
        rowStr
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((c) => c.trim());

      const headers = parseRow(trimmed);
      i += 2;

      const wrap = document.createElement('div');
      wrap.className = 'md-table-wrap';
      const table = document.createElement('table');
      const thead = document.createElement('thead');
      const trHead = document.createElement('tr');
      for (const h of headers) {
        const th = document.createElement('th');
        th.innerHTML = formatInline(h);
        trHead.appendChild(th);
      }
      thead.appendChild(trHead);
      table.appendChild(thead);

      const tbody = document.createElement('tbody');
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        const cells = parseRow(lines[i]);
        const tr = document.createElement('tr');
        for (let c = 0; c < headers.length; c++) {
          const td = document.createElement('td');
          td.innerHTML = formatInline(cells[c] || '');
          tr.appendChild(td);
        }
        tbody.appendChild(tr);
        i++;
      }
      table.appendChild(tbody);
      wrap.appendChild(table);
      container.appendChild(wrap);
      continue;
    }

    if (trimmed.startsWith('>')) {
      const bq = document.createElement('blockquote');
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      bq.innerHTML = quoteLines.map(formatInline).join('<br>');
      container.appendChild(bq);
      continue;
    }

    if (/^[-*+]\s+/.test(trimmed)) {
      const ul = document.createElement('ul');
      while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
        const li = document.createElement('li');
        li.innerHTML = formatInline(lines[i].trim().replace(/^[-*+]\s+/, ''));
        ul.appendChild(li);
        i++;
      }
      container.appendChild(ul);
      continue;
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      const ol = document.createElement('ol');
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        const li = document.createElement('li');
        li.innerHTML = formatInline(lines[i].trim().replace(/^\d+\.\s+/, ''));
        ol.appendChild(li);
        i++;
      }
      container.appendChild(ol);
      continue;
    }

    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(#{1,4}\s+|[-*+]\s+|\d+\.\s+|>|\||([-*_]){3,}$)/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i]);
      i++;
    }
    const p = document.createElement('p');
    p.innerHTML = paraLines.map(formatInline).join('<br>');
    container.appendChild(p);
  }

  return container;
}

function renderMarkdown(el: HTMLElement, raw: string) {
  const parts = raw.split(/```([\w.-]*)[ \t]*\n([\s\S]*?)```/g);
  el.innerHTML = '';

  for (let i = 0; i < parts.length; i += 3) {
    const textPart = parts[i];
    if (textPart && textPart.trim()) {
      el.appendChild(parseMarkdownBlock(textPart));
    }

    if (i + 2 < parts.length) {
      const lang = parts[i + 1] || 'code';
      const code = parts[i + 2];

      const block = document.createElement('div');
      block.className = 'code-block';

      const header = document.createElement('div');
      header.className = 'code-header';
      header.innerHTML = `<span>${escapeHtml(lang)}</span>`;

      const actions = document.createElement('div');
      actions.className = 'code-actions';

      const copyBtn = document.createElement('button');
      copyBtn.className = 'btn ghost mini';
      copyBtn.textContent = 'Copy';
      copyBtn.onclick = () => {
        navigator.clipboard?.writeText(code);
        copyBtn.textContent = 'Copied';
        setTimeout(() => (copyBtn.textContent = 'Copy'), 1200);
      };

      const insertBtn = document.createElement('button');
      insertBtn.className = 'btn secondary mini';
      insertBtn.textContent = 'Insert';
      insertBtn.onclick = () => {
        vscode.postMessage({ type: 'insertCode', code });
      };

      actions.append(copyBtn, insertBtn);
      header.appendChild(actions);

      const pre = document.createElement('pre');
      pre.textContent = code;

      block.append(header, pre);
      el.appendChild(block);
    }
  }
}

function renderDiffBox(diff: DiffSummary): HTMLDivElement {
  const box = document.createElement('div');
  box.className = 'diff-box';

  const header = document.createElement('div');
  header.className = 'diff-header';

  const fileBtn = document.createElement('button');
  fileBtn.className = 'btn ghost mini';
  fileBtn.textContent = diff.filePath;
  fileBtn.title = 'Open file in editor';
  fileBtn.onclick = () => vscode.postMessage({ type: 'openFile', path: diff.filePath });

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

function appendMessage(role: 'user' | 'assistant' | 'error' | 'info', text: string): HTMLDivElement {
  const empty = chatLog.querySelector('.empty-state');
  if (empty) empty.remove();

  const div = document.createElement('div');
  div.className = `msg ${role}`;
  if (role === 'assistant') {
    renderMarkdown(div, text);
  } else if (role === 'error') {
    const msgSpan = document.createElement('div');
    msgSpan.textContent = text;
    const actions = document.createElement('div');
    actions.className = 'error-actions';
    const logsBtn = document.createElement('button');
    logsBtn.type = 'button';
    logsBtn.className = 'btn mini secondary';
    logsBtn.textContent = 'Open Logs';
    logsBtn.addEventListener('click', () => vscode.postMessage({ type: 'openLogs' }));
    actions.appendChild(logsBtn);
    div.append(msgSpan, actions);
  } else {
    div.textContent = text;
  }
  chatLog.appendChild(div);
  chatLog.scrollTop = chatLog.scrollHeight;
  return div;
}

// Full-webview drag-and-drop with visual overlay (capture phase so textarea/children never swallow drops)
let dragDepth = 0;

function resetDragOverlay() {
  dragDepth = 0;
  dropOverlay.classList.add('hidden');
}

function extractUrisFromTransfer(dt: DataTransfer | null): string[] {
  if (!dt) return [];
  const collected: string[] = [];

  for (const mime of ['application/vnd.code.uri-list', 'text/uri-list']) {
    const raw = dt.getData(mime);
    if (raw) {
      for (const line of raw.split(/\r?\n/)) {
        const t = line.trim();
        if (t && !t.startsWith('#')) collected.push(t);
      }
    }
  }

  for (const jsonMime of ['ResourceURLs', 'codefiles']) {
    const raw = dt.getData(jsonMime);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          for (const u of parsed) {
            if (typeof u === 'string' && u.trim()) collected.push(u.trim());
          }
        }
      } catch {
        // Ignore malformed JSON
      }
    }
  }

  const codeEditors = dt.getData('codeeditors');
  if (codeEditors) {
    try {
      const parsed = JSON.parse(codeEditors);
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          const res = item?.resource;
          if (typeof res === 'string' && res.trim()) {
            collected.push(res.trim());
          } else if (res && typeof res.external === 'string' && res.external.trim()) {
            collected.push(res.external.trim());
          } else if (res && typeof res.path === 'string' && res.path.trim()) {
            collected.push(res.path.trim());
          }
        }
      }
    } catch {
      // Ignore malformed codeeditors payload
    }
  }

  if (collected.length === 0) {
    const plain = dt.getData('text/plain')?.trim() || '';
    if (plain) {
      for (const line of plain.split(/\r?\n/)) {
        const t = line.trim();
        if (!t) continue;
        if (
          t.startsWith('file://') ||
          t.startsWith('vscode-remote://') ||
          t.startsWith('vscode-vfs://') ||
          t.startsWith('/') ||
          /^[a-zA-Z]:[\\/]/.test(t) ||
          workspaceFiles.includes(t)
        ) {
          collected.push(t);
        }
      }
    }
  }

  return Array.from(new Set(collected));
}

document.addEventListener(
  'dragenter',
  (e) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepth++;
    dropOverlay.classList.remove('hidden');
  },
  { capture: true },
);

document.addEventListener(
  'dragover',
  (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer) {
      e.dataTransfer.dropEffect = 'copy';
    }
    dropOverlay.classList.remove('hidden');
  },
  { capture: true },
);

document.addEventListener(
  'dragleave',
  (e) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) {
      dropOverlay.classList.add('hidden');
    }
  },
  { capture: true },
);

document.addEventListener('dragend', resetDragOverlay, { capture: true });
window.addEventListener('blur', resetDragOverlay);

document.addEventListener(
  'drop',
  async (e) => {
    e.preventDefault();
    e.stopPropagation();
    resetDragOverlay();

    const uris = extractUrisFromTransfer(e.dataTransfer);
    if (uris.length > 0) {
      vscode.postMessage({ type: 'attachUris', uris });
      return;
    }

    if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
      for (const file of Array.from(e.dataTransfer.files)) {
        const isImage =
          file.type.startsWith('image/') ||
          /\.(png|jpe?g|webp|gif|bmp)$/i.test(file.name);
        if (isImage) {
          const dataUrl = await new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
            reader.onerror = () => resolve('');
            reader.readAsDataURL(file);
          });
          if (dataUrl) {
            vscode.postMessage({
              type: 'attachImage',
              name: file.name || 'dropped-image.png',
              mimeType: file.type || 'image/png',
              dataUrl,
            });
          }
          continue;
        }
        try {
          const text = await file.text();
          vscode.postMessage({ type: 'attachDroppedContent', name: file.name, content: text });
        } catch {
          // Ignore binary/unreadable files
        }
      }
    }
  },
  { capture: true },
);

function autoResizeTextarea() {
  promptInput.style.height = 'auto';
  promptInput.style.height = `${Math.min(160, Math.max(40, promptInput.scrollHeight))}px`;
}

function hideAtMenu() {
  atMenu.classList.add('hidden');
  atMenu.innerHTML = '';
  atMenuMode = null;
  atMatches = [];
  hashMatches = [];
  slashMatches = [];
  atTokenRange = null;
  atSelectedIndex = 0;
}

function getActiveMenuLength(): number {
  if (atMenuMode === 'hash') return hashMatches.length;
  if (atMenuMode === 'slash') return slashMatches.length;
  return atMatches.length;
}

function renderAtMenu() {
  atMenu.innerHTML = '';
  const total = getActiveMenuLength();
  if (total === 0) {
    atMenu.classList.add('hidden');
    return;
  }
  if (atMenuMode === 'slash') {
    slashMatches.forEach((sc, idx) => {
      const item = document.createElement('button');
      item.type = 'button';
      item.className = `at-item${idx === atSelectedIndex ? ' active' : ''}`;
      const nameSpan = document.createElement('span');
      nameSpan.className = 'at-item-name';
      nameSpan.textContent = sc.cmd.trim();
      item.appendChild(nameSpan);
      const dirSpan = document.createElement('span');
      dirSpan.className = 'at-item-dir';
      dirSpan.textContent = sc.description;
      item.appendChild(dirSpan);
      item.addEventListener('mousedown', (ev) => {
        ev.preventDefault();
        selectAtMatch(idx);
      });
      atMenu.appendChild(item);
    });
  } else if (atMenuMode === 'hash') {
    hashMatches.forEach((persona, idx) => {
      const item = document.createElement('button');
      item.type = 'button';
      item.className = `at-item${idx === atSelectedIndex ? ' active' : ''}`;
      const nameSpan = document.createElement('span');
      nameSpan.className = 'at-item-name';
      nameSpan.textContent = `#${persona.id}`;
      item.appendChild(nameSpan);
      const descText = persona.description || persona.name;
      if (descText) {
        const dirSpan = document.createElement('span');
        dirSpan.className = 'at-item-dir';
        dirSpan.textContent = descText;
        item.appendChild(dirSpan);
      }
      item.addEventListener('mousedown', (ev) => {
        ev.preventDefault();
        selectAtMatch(idx);
      });
      atMenu.appendChild(item);
    });
  } else {
    atMatches.forEach((filePath, idx) => {
      const item = document.createElement('button');
      item.type = 'button';
      item.className = `at-item${idx === atSelectedIndex ? ' active' : ''}`;
      const slash = filePath.lastIndexOf('/');
      const base = slash >= 0 ? filePath.slice(slash + 1) : filePath;
      const dir = slash >= 0 ? filePath.slice(0, slash) : '';
      const baseSpan = document.createElement('span');
      baseSpan.className = 'at-item-name';
      baseSpan.textContent = base;
      item.appendChild(baseSpan);
      if (dir) {
        const dirSpan = document.createElement('span');
        dirSpan.className = 'at-item-dir';
        dirSpan.textContent = dir;
        item.appendChild(dirSpan);
      }
      item.addEventListener('mousedown', (ev) => {
        ev.preventDefault();
        selectAtMatch(idx);
      });
      atMenu.appendChild(item);
    });
  }
  atMenu.classList.remove('hidden');
  const activeEl = atMenu.querySelector('.at-item.active') as HTMLElement | null;
  activeEl?.scrollIntoView({ block: 'nearest' });
}

function selectAtMatch(idx: number) {
  if (!atTokenRange) return;
  if (atMenuMode === 'slash') {
    const chosen = slashMatches[idx];
    if (!chosen) return;
    const val = promptInput.value;
    const before = val.slice(0, atTokenRange.start);
    const after = val.slice(atTokenRange.end);
    promptInput.value = `${before}${chosen.cmd}${after}`;
    const nextCaret = before.length + chosen.cmd.length;
    promptInput.setSelectionRange(nextCaret, nextCaret);
    promptInput.focus();
    autoResizeTextarea();
    hideAtMenu();
    return;
  }
  if (atMenuMode === 'hash') {
    const chosen = hashMatches[idx];
    if (!chosen) return;
    const val = promptInput.value;
    const before = val.slice(0, atTokenRange.start);
    const after = val.slice(atTokenRange.end);
    const inserted = `#${chosen.id} `;
    promptInput.value = `${before}${inserted}${after}`;
    const nextCaret = before.length + inserted.length;
    promptInput.setSelectionRange(nextCaret, nextCaret);
    promptInput.focus();
    autoResizeTextarea();
    hideAtMenu();
    return;
  }
  const chosen = atMatches[idx];
  if (!chosen) return;
  const val = promptInput.value;
  const before = val.slice(0, atTokenRange.start);
  const after = val.slice(atTokenRange.end);
  const inserted = `@${chosen} `;
  promptInput.value = `${before}${inserted}${after}`;
  const nextCaret = before.length + inserted.length;
  promptInput.setSelectionRange(nextCaret, nextCaret);
  promptInput.focus();
  autoResizeTextarea();
  hideAtMenu();
  vscode.postMessage({ type: 'attachRelativePaths', paths: [chosen] });
}

function updateAtAutocomplete() {
  const caret = promptInput.selectionStart ?? promptInput.value.length;
  const beforeCaret = promptInput.value.slice(0, caret);

  const slashMatch = beforeCaret.match(/(?:^|\s)\/([^\s\/]*)$/);
  if (slashMatch) {
    const query = slashMatch[1].toLowerCase();
    const slashStart = caret - slashMatch[1].length - 1;
    slashMatches = SLASH_COMMANDS.filter(
      (c) => !query || c.cmd.toLowerCase().includes(query) || c.description.toLowerCase().includes(query)
    );
    atMatches = [];
    hashMatches = [];
    if (slashMatches.length === 0) {
      hideAtMenu();
      return;
    }
    atMenuMode = 'slash';
    atTokenRange = { start: slashStart, end: caret };
    atSelectedIndex = 0;
    renderAtMenu();
    return;
  }

  const hashMatch = beforeCaret.match(/(?:^|\s)#([^\s#]*)$/);
  if (hashMatch) {
    const query = hashMatch[1].toLowerCase();
    const hashStart = caret - hashMatch[1].length - 1;
    if (personas.length === 0) {
      vscode.postMessage({ type: 'listPersonas' });
    }
    const scored: Array<{ persona: PersonaItem; score: number }> = [];
    for (const p of personas) {
      const idLow = p.id.toLowerCase();
      const nameLow = p.name.toLowerCase();
      const descLow = p.description.toLowerCase();
      if (!query) {
        scored.push({ persona: p, score: 1 });
      } else if (idLow.startsWith(query)) {
        scored.push({ persona: p, score: 0 });
      } else if (nameLow.startsWith(query)) {
        scored.push({ persona: p, score: 1 });
      } else if (idLow.includes(query) || nameLow.includes(query)) {
        scored.push({ persona: p, score: 2 });
      } else if (descLow.includes(query)) {
        scored.push({ persona: p, score: 3 });
      }
    }
    scored.sort((a, b) => a.score - b.score || a.persona.id.localeCompare(b.persona.id));
    hashMatches = scored.slice(0, 12).map((x) => x.persona);
    atMatches = [];
    if (hashMatches.length === 0) {
      hideAtMenu();
      return;
    }
    atMenuMode = 'hash';
    atTokenRange = { start: hashStart, end: caret };
    atSelectedIndex = 0;
    renderAtMenu();
    return;
  }

  const match = beforeCaret.match(/(?:^|\s)@([^\s@]*)$/);
  if (!match) {
    hideAtMenu();
    return;
  }
  const query = match[1].toLowerCase();
  const atStart = caret - match[1].length - 1;
  if (workspaceFiles.length === 0) {
    vscode.postMessage({ type: 'listWorkspaceFiles' });
  }
  const scored: Array<{ file: string; score: number }> = [];
  for (const file of workspaceFiles) {
    const lower = file.toLowerCase();
    const base = (file.split('/').pop() || file).toLowerCase();
    if (!query) {
      scored.push({ file, score: 1 });
    } else if (base.startsWith(query)) {
      scored.push({ file, score: 0 });
    } else if (lower.startsWith(query)) {
      scored.push({ file, score: 1 });
    } else if (base.includes(query)) {
      scored.push({ file, score: 2 });
    } else if (lower.includes(query)) {
      scored.push({ file, score: 3 });
    }
  }
  scored.sort((a, b) => a.score - b.score || a.file.length - b.file.length || a.file.localeCompare(b.file));
  atMatches = scored.slice(0, 12).map((s) => s.file);
  hashMatches = [];
  if (atMatches.length === 0) {
    hideAtMenu();
    return;
  }
  atMenuMode = 'at';
  atTokenRange = { start: atStart, end: caret };
  atSelectedIndex = 0;
  renderAtMenu();
}

function sendPrompt() {
  if (generating) {
    vscode.postMessage({ type: 'stopGeneration' });
    return;
  }
  const rawText = promptInput.value.trim();
  if (!rawText && attachedImages.length === 0) return;
  const text = rawText || 'Describe or analyze the attached image(s).';

  hideAtMenu();
  const atPaths: string[] = [];
  const atRe = /(?:^|\s)@([^\s@]+)/g;
  let m: RegExpExecArray | null;
  while ((m = atRe.exec(text)) !== null) {
    const token = m[1];
    const exact = workspaceFiles.find((f) => f === token || f.toLowerCase() === token.toLowerCase());
    if (exact) atPaths.push(exact);
  }
  if (atPaths.length > 0) {
    vscode.postMessage({ type: 'attachRelativePaths', paths: Array.from(new Set(atPaths)) });
  }

  setPlanEditMode(false);
  appendMessage('user', text);
  promptInput.value = '';
  autoResizeTextarea();
  vscode.postMessage({
    type: 'sendMessage',
    modelId: modelSelect.value,
    mode: modeSelect.value as AgentMode,
    methodology: methodologySelect.value,
    text,
    attachment: pendingSelection,
  });
  pendingSelection = null;
  renderChips();
}

promptInput.addEventListener('paste', (e) => {
  const items = e.clipboardData?.items;
  if (!items) return;
  for (const item of Array.from(items)) {
    if (item.type.startsWith('image/')) {
      const file = item.getAsFile();
      if (!file) continue;
      e.preventDefault();
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = typeof reader.result === 'string' ? reader.result : '';
        if (dataUrl) {
          const ext = item.type.split('/')[1] || 'png';
          vscode.postMessage({
            type: 'attachImage',
            name: file.name || `pasted-${Date.now()}.${ext}`,
            mimeType: item.type,
            dataUrl,
          });
        }
      };
      reader.readAsDataURL(file);
    }
  }
});

promptInput.addEventListener('input', () => {
  autoResizeTextarea();
  updateAtAutocomplete();
});

modeSelect.addEventListener('change', () => {
  vscode.postMessage({ type: 'setMode', mode: modeSelect.value });
});

methodologySelect.addEventListener('change', () => {
  vscode.postMessage({ type: 'setMethodology', methodology: methodologySelect.value });
});

themeSelect?.addEventListener('change', () => {
  document.body.setAttribute('data-theme', themeSelect.value || 'default');
  vscode.postMessage({ type: 'setTheme', theme: themeSelect.value });
});

modelSelect.addEventListener('change', () => {
  updateModelControls();
  vscode.postMessage({ type: 'selectModel', modelId: modelSelect.value });
});

loadBtn.addEventListener('click', () => {
  const selected = models.find((m) => m.id === modelSelect.value);
  if (!selected) return;
  if (selected.state === 'loaded') {
    vscode.postMessage({ type: 'unloadModel', instanceId: selected.instance_id || selected.id });
  } else {
    vscode.postMessage({ type: 'loadModel', modelId: selected.id });
  }
});

refreshBtn.addEventListener('click', () => vscode.postMessage({ type: 'refreshModels' }));
sessionsBtn.addEventListener('click', () => vscode.postMessage({ type: 'showSessions' }));
pickFilesBtn.addEventListener('click', () => vscode.postMessage({ type: 'pickFiles' }));
attachBtn.addEventListener('click', () => vscode.postMessage({ type: 'attachSelection' }));
contextMeterBtn.addEventListener('click', () => contextPopover.classList.toggle('hidden'));
editContextLimitBtn.addEventListener('click', () => {
  contextPopover.classList.add('hidden');
  vscode.postMessage({ type: 'openContextConfig' });
});
compactNowBtn.addEventListener('click', () => {
  contextPopover.classList.add('hidden');
  vscode.postMessage({ type: 'compactNow' });
});

clearChatBtn.addEventListener('click', () => {
  chatLog.innerHTML =
    '<div class="empty-state"><div class="empty-badge">AI · LOCAL</div><div class="empty-title">Studio Companion</div><div class="empty-sub">Use <code>@file</code>, <code>#persona</code>, paste or drop images, speak with the mic, or switch to <strong>Express</strong>.</div><div class="empty-actions"><button type="button" class="quick-pill" data-prompt="Explain what the active file does and highlight any potential issues.">Explain open file</button><button type="button" class="quick-pill" data-prompt="Review the active file for bugs, edge cases, and error handling gaps.">Find bugs</button><button type="button" class="quick-pill" data-prompt="Write comprehensive unit tests for the active file.">Write tests</button><button type="button" class="quick-pill" data-prompt="Refactor the active file to improve clarity and maintainability.">Refactor</button></div></div>';
  expressProgressBar.classList.add('hidden');
  setPlanEditMode(false);
  currentAssistantEl = null;
  currentAssistantRaw = '';
  currentThinkEl = null;
  currentThinkBody = null;
  vscode.postMessage({ type: 'clearChat' });
});
micBtn.addEventListener('click', () => vscode.postMessage({ type: 'toggleMic' }));

chatLog.addEventListener('click', (e) => {
  const target = (e.target as HTMLElement | null)?.closest('.quick-pill') as HTMLElement | null;
  if (!target) return;
  const prompt = target.getAttribute('data-prompt') || '';
  if (!prompt) return;
  promptInput.value = prompt;
  autoResizeTextarea();
  promptInput.focus();
});

sendBtn.addEventListener('click', sendPrompt);
promptInput.addEventListener('keydown', (e) => {
  const menuLen = getActiveMenuLength();
  if (!atMenu.classList.contains('hidden') && menuLen > 0) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      atSelectedIndex = (atSelectedIndex + 1) % menuLen;
      renderAtMenu();
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      atSelectedIndex = (atSelectedIndex - 1 + menuLen) % menuLen;
      renderAtMenu();
      return;
    }
    if ((e.key === 'Enter' && !e.shiftKey) || e.key === 'Tab') {
      e.preventDefault();
      selectAtMatch(atSelectedIndex);
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      hideAtMenu();
      return;
    }
  }
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendPrompt();
  }
});

window.addEventListener('message', (event) => {
  const msg = event.data;
  switch (msg.type) {
    case 'initMode':
      modeSelect.value = msg.mode || 'manual';
      if (msg.methodology) methodologySelect.value = msg.methodology;
      break;

    case 'restoreSession': {
      const sess = msg.session;
      if (!sess) break;
      if (sess.mode) modeSelect.value = sess.mode;
      if (sess.methodology) methodologySelect.value = sess.methodology;
      chatLog.innerHTML = '';
      currentAssistantEl = null;
      currentAssistantRaw = '';
      currentThinkEl = null;
      currentThinkBody = null;
      toolCardEls.clear();
      const items = Array.isArray(sess.uiMessages) ? sess.uiMessages : [];
      if (items.length === 0) {
        chatLog.innerHTML =
          '<div class="empty-state"><div class="empty-badge">AI · LOCAL</div><div class="empty-title">Studio Companion</div><div class="empty-sub">Use <code>@file</code>, <code>#persona</code>, paste or drop images, speak with the mic, or switch to <strong>Express</strong>.</div><div class="empty-actions"><button type="button" class="quick-pill" data-prompt="Explain what the active file does and highlight any potential issues.">Explain open file</button><button type="button" class="quick-pill" data-prompt="Review the active file for bugs, edge cases, and error handling gaps.">Find bugs</button><button type="button" class="quick-pill" data-prompt="Write comprehensive unit tests for the active file.">Write tests</button><button type="button" class="quick-pill" data-prompt="Refactor the active file to improve clarity and maintainability.">Refactor</button></div></div>';
      } else {
        for (const item of items) {
          if (item.type === 'user' || item.type === 'assistant' || item.type === 'error' || item.type === 'info') {
            appendMessage(item.type, item.text || '');
          } else if (item.type === 'think') {
            const card = document.createElement('details');
            card.className = 'think-card';
            const summary = document.createElement('summary');
            summary.textContent = 'Thought process';
            const body = document.createElement('div');
            body.className = 'think-body';
            body.textContent = item.text || '';
            card.append(summary, body);
            chatLog.appendChild(card);
          } else if (item.type === 'tool') {
            const card = document.createElement('div');
            card.className = 'tool-card';
            const headerRow = document.createElement('div');
            headerRow.className = 'tool-header-row';
            const title = document.createElement('span');
            title.className = 'tool-header';
            title.textContent = item.toolName || 'tool';
            const badge = document.createElement('span');
            badge.className = 'tool-badge done';
            badge.textContent = '✓ Done';
            headerRow.append(title, badge);
            card.appendChild(headerRow);
            if (item.diff) {
              card.appendChild(renderDiffBox(item.diff));
            } else {
              if (item.toolArgs) {
                const argsDiv = document.createElement('div');
                argsDiv.className = 'tool-args';
                argsDiv.textContent = item.toolArgs;
                card.appendChild(argsDiv);
              }
              if (item.toolResult) {
                const resDiv = document.createElement('div');
                resDiv.className = 'tool-args';
                resDiv.textContent = String(item.toolResult).slice(0, 260);
                card.appendChild(resDiv);
              }
            }
            chatLog.appendChild(card);
          } else if (item.type === 'compacted' && item.compactResult) {
            const r = item.compactResult;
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
            chatLog.appendChild(card);
          }
        }
        chatLog.scrollTop = chatLog.scrollHeight;
      }
      break;
    }

    case 'models': {
      models = msg.models || [];
      modelSelect.innerHTML = '';
      if (models.length === 0) {
        const opt = document.createElement('option');
        opt.value = '';
        opt.textContent = 'No models found';
        modelSelect.appendChild(opt);
      } else {
        for (const m of models) {
          const opt = document.createElement('option');
          opt.value = m.id;
          opt.textContent = `${m.state === 'loaded' ? '● ' : '○ '}${m.id}`;
          modelSelect.appendChild(opt);
        }
        if (msg.selectedModelId && models.some((m) => m.id === msg.selectedModelId)) {
          modelSelect.value = msg.selectedModelId;
        }
      }
      updateModelControls();
      break;
    }

    case 'modelBusy':
      loadBtn.disabled = msg.busy;
      break;

    case 'workspaceFiles':
      workspaceFiles = Array.isArray(msg.files) ? msg.files : [];
      if (!atMenu.classList.contains('hidden')) {
        updateAtAutocomplete();
      }
      break;

    case 'personas':
      personas = Array.isArray(msg.personas) ? msg.personas : [];
      if (!atMenu.classList.contains('hidden') && atMenuMode === 'hash') {
        updateAtAutocomplete();
      }
      break;

    case 'themeChanged': {
      const themeName = String(msg.theme || 'default');
      document.body.setAttribute('data-theme', themeName);
      if (themeSelect) themeSelect.value = themeName;
      if (typeof msg.fontFamily === 'string' && msg.fontFamily.trim()) {
        document.documentElement.style.setProperty('--sc-font', msg.fontFamily.trim());
      }
      if (msg.overrides && typeof msg.overrides === 'object') {
        for (const [k, v] of Object.entries(msg.overrides)) {
          if (k.startsWith('--sc-') && typeof v === 'string') {
            document.documentElement.style.setProperty(k, v);
          }
        }
      }
      break;
    }

    case 'micState': {
      const state = msg.state as 'idle' | 'recording' | 'transcribing';
      micBtn.classList.toggle('recording', state === 'recording');
      micBtn.classList.toggle('transcribing', state === 'transcribing');
      micBtn.disabled = state === 'transcribing';
      micBtn.title =
        state === 'recording'
          ? 'Recording... click to stop & transcribe'
          : state === 'transcribing'
            ? 'Transcribing audio...'
            : 'Voice input (record & transcribe)';
      break;
    }

    case 'sttTranscript': {
      const transcript = String(msg.text || '').trim();
      if (transcript) {
        const cur = promptInput.value;
        promptInput.value = cur ? `${cur.trimEnd()} ${transcript}` : transcript;
        autoResizeTextarea();
        promptInput.focus();
      }
      break;
    }

    case 'attachmentsUpdated':
      activeFileChip = msg.activeFile
        ? {
            id: msg.activeFile.id,
            filePath: msg.activeFile.filePath,
            estimatedTokens: msg.activeFile.estimatedTokens,
          }
        : null;
      includeActiveFile = Boolean(msg.includeActiveFile);
      manualFiles = msg.manualFiles || [];
      attachedImages = msg.images || [];
      renderChips();
      break;

    case 'changedFilesUpdated':
      renderChangedFilesTray(msg.files || [], Boolean(msg.isExpress));
      break;

    case 'selectionAttached':
      pendingSelection = msg.selection;
      renderChips();
      break;

    case 'contextUsage': {
      const total = Number(msg.totalTokens || 0);
      const max = msg.maxTokens ? Number(msg.maxTokens) : null;
      if (!max) {
        meterFill.style.width = '0%';
        meterFill.className = 'meter-fill';
        meterLabel.textContent = `${formatK(total)}t`;
        contextMeterBtn.title = `Estimated ${formatK(total)} tokens (model max context unknown)`;
        contextBreakdown.textContent = `${formatK(total)} tokens · Sys ${formatK(msg.systemTokens)} · Files ${formatK(msg.attachmentTokens)} · Chat ${formatK(msg.historyTokens)}`;
      } else {
        const pct = Math.min(100, Math.round((total / max) * 100));
        meterFill.style.width = `${pct}%`;
        meterFill.className = `meter-fill ${pct >= 85 ? 'danger' : pct >= 65 ? 'warn' : ''}`;
        meterLabel.textContent = `${pct}%`;
        const manualLimit = msg.manualLimit ? Number(msg.manualLimit) : null;
        const limitTag = manualLimit ? ` (manual cap ${formatK(manualLimit)})` : '';
        contextMeterBtn.title = `${formatK(total)} / ${formatK(max)}${limitTag} (${pct}%) — Click for details`;
        contextBreakdown.textContent = `${formatK(total)} / ${formatK(max)}${limitTag} · Sys ${formatK(msg.systemTokens)} · Files ${formatK(msg.attachmentTokens)} · Chat ${formatK(msg.historyTokens)}`;
      }
      break;
    }

    case 'methodologyDoubt': {
      const d = msg.doubt;
      if (!d) break;
      const empty = chatLog.querySelector('.empty-state');
      if (empty) empty.remove();

      const card = document.createElement('div');
      card.className = 'express-card doubt-card';

      const header = document.createElement('div');
      header.className = 'express-header';
      header.innerHTML = `<span class="express-title">${escapeHtml(d.title || 'Confirm Intent & Cases')}</span><span class="express-badge">${escapeHtml(msg.label || 'DD')}</span>`;

      const q = document.createElement('div');
      q.className = 'express-outcome';
      q.textContent = d.question || '';
      card.append(header, q);

      if (Array.isArray(d.assumptions) && d.assumptions.length > 0) {
        const assumpWrap = document.createElement('div');
        assumpWrap.className = 'assumptions-box';
        assumpWrap.innerHTML = `<div class="assumptions-title">Assumptions taken in:</div>`;
        const ul = document.createElement('ul');
        ul.className = 'assumptions-list';
        for (const a of d.assumptions) {
          const li = document.createElement('li');
          li.textContent = a;
          ul.appendChild(li);
        }
        assumpWrap.appendChild(ul);
        card.appendChild(assumpWrap);
      }

      const selectedSet = new Set<string>();
      const optsWrap = document.createElement('div');
      optsWrap.className = 'doubt-options';
      for (const opt of d.options || []) {
        const pill = document.createElement('button');
        pill.type = 'button';
        pill.className = 'doubt-option-pill';
        pill.textContent = opt;
        pill.onclick = () => {
          if (selectedSet.has(opt)) {
            selectedSet.delete(opt);
            pill.classList.remove('selected');
          } else {
            selectedSet.add(opt);
            pill.classList.add('selected');
          }
        };
        optsWrap.appendChild(pill);
      }

      const otherInput = document.createElement('input');
      otherInput.type = 'text';
      otherInput.className = 'guidance-input';
      otherInput.placeholder = d.placeholder || 'Other (enter custom cases, scenarios, or constraints)...';

      const actions = document.createElement('div');
      actions.className = 'tool-actions';

      const submitBtn = document.createElement('button');
      submitBtn.className = 'btn primary mini';
      submitBtn.textContent = '✓ Confirm & Continue';
      submitBtn.onclick = () => {
        const selected = Array.from(selectedSet);
        const otherText = otherInput.value.trim();
        optsWrap.remove();
        otherInput.remove();
        actions.remove();
        const summary = document.createElement('div');
        summary.className = 'doubt-summary';
        const parts = [...selected, ...(otherText ? [`Other: ${otherText}`] : [])];
        summary.textContent = parts.length ? `Selected: ${parts.join(' · ')}` : 'Proceeding with stated assumptions';
        card.appendChild(summary);
        vscode.postMessage({ type: 'doubtResponse', skipped: false, selected, otherText });
      };

      const skipBtn = document.createElement('button');
      skipBtn.className = 'btn ghost mini';
      skipBtn.textContent = 'Skip';
      skipBtn.onclick = () => {
        optsWrap.remove();
        otherInput.remove();
        actions.remove();
        const summary = document.createElement('div');
        summary.className = 'doubt-summary';
        summary.textContent = 'Skipped — proceeding with stated assumptions';
        card.appendChild(summary);
        vscode.postMessage({ type: 'doubtResponse', skipped: true, selected: [], otherText: '' });
      };

      actions.append(submitBtn, skipBtn);
      card.append(optsWrap, otherInput, actions);
      chatLog.appendChild(card);
      chatLog.scrollTop = chatLog.scrollHeight;
      break;
    }

    case 'expressPushReady': {
      const card = document.createElement('div');
      card.className = 'express-card';

      const header = document.createElement('div');
      header.className = 'express-header';
      header.innerHTML = `<span class="express-title">Express Branch Ready to Push</span><span class="express-badge">${escapeHtml(String(msg.commitCount || 0))} commit(s)</span>`;

      const detail = document.createElement('div');
      detail.className = 'express-outcome';
      detail.innerHTML = `Branch <code>${escapeHtml(msg.branchName || '')}</code> has committed handoff steps. Push to origin?`;

      const actions = document.createElement('div');
      actions.className = 'tool-actions';

      const pushBtn = document.createElement('button');
      pushBtn.className = 'btn primary mini';
      pushBtn.textContent = '↑ Push Branch';
      pushBtn.onclick = () => {
        actions.remove();
        vscode.postMessage({ type: 'pushExpressBranch', branchName: msg.branchName });
      };

      const keepBtn = document.createElement('button');
      keepBtn.className = 'btn ghost mini';
      keepBtn.textContent = 'Keep Local';
      keepBtn.onclick = () => {
        actions.remove();
      };

      actions.append(pushBtn, keepBtn);
      card.append(header, detail, actions);
      chatLog.appendChild(card);
      chatLog.scrollTop = chatLog.scrollHeight;
      break;
    }

    case 'expressPlanReady': {
      if (activePlanCardActions) {
        activePlanCardActions.remove();
        activePlanCardActions = null;
      }

      const empty = chatLog.querySelector('.empty-state');
      if (empty) empty.remove();

      const card = document.createElement('div');
      card.className = 'express-card';

      const header = document.createElement('div');
      header.className = 'express-header';
      const methBadge =
        msg.methodology && msg.methodology !== 'standard'
          ? `<span class="express-badge">${escapeHtml(msg.methodologyLabel || msg.methodology)}</span>`
          : '';
      header.innerHTML =
        `<span class="express-title">Express Plan Ready</span><div class="tool-actions">${methBadge}<span class="express-badge">Context Cleared</span></div>`;

      const outcome = document.createElement('div');
      outcome.className = 'express-outcome';
      outcome.textContent = msg.userOutcome || '';

      const ol = document.createElement('ol');
      ol.className = 'express-tasks';
      for (const t of msg.tasks || []) {
        const li = document.createElement('li');
        li.textContent = t.title;
        ol.appendChild(li);
      }

      const actions = document.createElement('div');
      actions.className = 'tool-actions';
      activePlanCardActions = actions;

      const approveBtn = document.createElement('button');
      approveBtn.className = 'btn primary mini';
      approveBtn.textContent = '✓ Approve & Run';
      approveBtn.onclick = () => {
        setPlanEditMode(false);
        actions.remove();
        activePlanCardActions = null;
        vscode.postMessage({ type: 'approveExpressPlan' });
      };

      const editBtn = document.createElement('button');
      editBtn.className = 'btn secondary mini';
      editBtn.textContent = '✎ Edit Plan';
      editBtn.onclick = () => setPlanEditMode(true);

      const openBtn = document.createElement('button');
      openBtn.className = 'btn ghost mini';
      openBtn.textContent = 'handoff.md';
      openBtn.onclick = () => vscode.postMessage({ type: 'openHandoff' });

      const cancelBtn = document.createElement('button');
      cancelBtn.className = 'btn ghost mini';
      cancelBtn.textContent = 'Cancel';
      cancelBtn.onclick = () => {
        setPlanEditMode(false);
        actions.remove();
        activePlanCardActions = null;
        vscode.postMessage({ type: 'cancelExpressPlan' });
      };

      actions.append(approveBtn, editBtn, openBtn, cancelBtn);
      card.append(header, outcome);
      if (Array.isArray(msg.assumptions) && msg.assumptions.length > 0) {
        const assumpWrap = document.createElement('div');
        assumpWrap.className = 'assumptions-box';
        assumpWrap.innerHTML = '<div class="assumptions-title">Assumptions &amp; Inputs Taken In:</div>';
        const aList = document.createElement('ul');
        aList.className = 'assumptions-list';
        for (const a of msg.assumptions) {
          const li = document.createElement('li');
          li.textContent = a;
          aList.appendChild(li);
        }
        assumpWrap.appendChild(aList);
        card.appendChild(assumpWrap);
      }
      card.append(ol, actions);
      chatLog.appendChild(card);
      chatLog.scrollTop = chatLog.scrollHeight;
      break;
    }

    case 'expressProgress': {
      expressProgressBar.classList.remove('hidden');
      const idx = Number(msg.taskIndex || 0) + 1;
      const total = Math.max(1, Number(msg.totalTasks || 1));
      const pct = Math.round((idx / total) * 100);
      epbLabel.textContent = `Task ${idx}/${total}: ${msg.title}`;
      epbAttempt.textContent = `Attempt ${msg.attempt}/3`;
      epbFill.style.width = `${pct}%`;

      const banner = document.createElement('div');
      banner.className = 'express-progress';
      banner.textContent = `Task ${idx}/${total} (Attempt ${msg.attempt}/3) · ${msg.title}`;
      chatLog.appendChild(banner);
      chatLog.scrollTop = chatLog.scrollHeight;
      break;
    }

    case 'expressEscalation': {
      const card = document.createElement('div');
      card.className = 'express-card escalation';

      const title = document.createElement('div');
      title.className = 'express-title';
      title.textContent = `Escalated after ${msg.attempts} failed attempts`;

      const detail = document.createElement('div');
      detail.className = 'express-outcome';
      detail.textContent = `Task: ${msg.taskTitle} — Error: ${msg.error}`;

      const input = document.createElement('input');
      input.className = 'guidance-input';
      input.type = 'text';
      input.placeholder = 'Optional guidance or fix to log in problem_faced.md...';

      const actions = document.createElement('div');
      actions.className = 'tool-actions';

      const retryBtn = document.createElement('button');
      retryBtn.className = 'btn primary mini';
      retryBtn.textContent = 'Retry';
      retryBtn.onclick = () => {
        actions.remove();
        input.remove();
        vscode.postMessage({ type: 'escalationResponse', action: 'retry', guidance: input.value.trim() });
      };

      const skipBtn = document.createElement('button');
      skipBtn.className = 'btn secondary mini';
      skipBtn.textContent = 'Skip Task';
      skipBtn.onclick = () => {
        actions.remove();
        input.remove();
        vscode.postMessage({ type: 'escalationResponse', action: 'skip' });
      };

      const openBtn = document.createElement('button');
      openBtn.className = 'btn ghost mini';
      openBtn.textContent = 'handoff.md';
      openBtn.onclick = () => vscode.postMessage({ type: 'openHandoff' });

      const stopBtn = document.createElement('button');
      stopBtn.className = 'btn ghost mini';
      stopBtn.textContent = 'Stop';
      stopBtn.onclick = () => {
        actions.remove();
        input.remove();
        vscode.postMessage({ type: 'escalationResponse', action: 'stop' });
      };

      actions.append(retryBtn, skipBtn, openBtn, stopBtn);
      card.append(title, detail, input, actions);
      chatLog.appendChild(card);
      chatLog.scrollTop = chatLog.scrollHeight;
      break;
    }

    case 'compacting':
      compactNowBtn.disabled = Boolean(msg.active);
      if (msg.active) {
        liveStatusText.textContent = 'Compacting conversation with LLM...';
        startTimer('COMPACT');
      } else if (!generating) {
        stopTimer();
      }
      break;

    case 'compacted': {
      const r = msg.result;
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
      chatLog.scrollTop = chatLog.scrollHeight;
      break;
    }

    case 'prefillPrompt':
      promptInput.value = msg.text || '';
      autoResizeTextarea();
      promptInput.focus();
      break;

    case 'generationStart':
      generating = true;
      sendBtn.innerHTML = STOP_ICON;
      sendBtn.title = 'Stop generation';
      currentAssistantEl = null;
      currentAssistantRaw = '';
      currentThinkEl = null;
      currentThinkBody = null;
      liveStatusText.textContent = 'Connecting to LM Studio...';
      startTimer(msg.phase || 'WORKING');
      break;

    case 'agentStatus':
      if (msg.phase) livePhase.textContent = msg.phase;
      liveStatusText.textContent = msg.status || 'Working...';
      break;

    case 'reasoningToken':
      livePhase.textContent = 'THINKING';
      if (!currentThinkEl) {
        currentThinkEl = document.createElement('details');
        currentThinkEl.className = 'think-card';
        currentThinkEl.open = true;
        const summary = document.createElement('summary');
        summary.textContent = 'Thinking...';
        currentThinkBody = document.createElement('div');
        currentThinkBody.className = 'think-body';
        currentThinkEl.append(summary, currentThinkBody);
        chatLog.appendChild(currentThinkEl);
      }
      if (currentThinkBody) {
        currentThinkBody.textContent += msg.delta;
        currentThinkBody.scrollTop = currentThinkBody.scrollHeight;
      }
      chatLog.scrollTop = chatLog.scrollHeight;
      break;

    case 'streamToken':
      if (currentThinkEl) {
        const s = currentThinkEl.querySelector('summary');
        if (s) s.textContent = 'Thought process';
        currentThinkEl.open = false;
        currentThinkEl = null;
        currentThinkBody = null;
      }
      if (!currentAssistantEl) {
        currentAssistantEl = appendMessage('assistant', '');
      }
      currentAssistantRaw += msg.delta;
      renderMarkdown(currentAssistantEl, currentAssistantRaw);
      chatLog.scrollTop = chatLog.scrollHeight;
      break;

    case 'assistantTurnEnd':
      if (currentThinkEl) {
        const s = currentThinkEl.querySelector('summary');
        if (s) s.textContent = 'Thought process';
        currentThinkEl.open = false;
      }
      currentThinkEl = null;
      currentThinkBody = null;
      currentAssistantEl = null;
      currentAssistantRaw = '';
      break;

    case 'toolStart': {
      const card = document.createElement('div');
      card.className = 'tool-card running';
      const headerRow = document.createElement('div');
      headerRow.className = 'tool-header-row';
      const title = document.createElement('span');
      title.className = 'tool-header';
      title.textContent = msg.call.function.name;
      const badge = document.createElement('span');
      badge.className = `tool-badge ${msg.requiresApproval ? 'warn' : 'running'}`;
      badge.textContent = msg.isEscalation
        ? 'Escalation Required'
        : msg.requiresApproval
          ? 'Awaiting Approval'
          : 'Running';
      headerRow.append(title, badge);
      card.appendChild(headerRow);

      if (msg.guardrailReason) {
        const guardBanner = document.createElement('div');
        guardBanner.className = `guardrail-banner ${msg.isEscalation ? 'escalation' : ''}`;
        guardBanner.textContent = `Guardrail: ${msg.guardrailReason}`;
        card.appendChild(guardBanner);
      }

      if (msg.previewDiff) {
        card.appendChild(renderDiffBox(msg.previewDiff));
      } else {
        const argsDiv = document.createElement('div');
        argsDiv.className = 'tool-args';
        argsDiv.textContent = msg.call.function.arguments || '{}';
        card.appendChild(argsDiv);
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
          badge.textContent = 'Approved';
          badge.className = 'tool-badge done';
          vscode.postMessage({ type: 'approvalResponse', callId: msg.call.id, approved: true });
        };
        reject.onclick = () => {
          actions.remove();
          badge.textContent = 'Rejected';
          badge.className = 'tool-badge';
          vscode.postMessage({ type: 'approvalResponse', callId: msg.call.id, approved: false });
        };
        actions.append(approve, reject);
        card.appendChild(actions);
      }

      chatLog.appendChild(card);
      toolCardEls.set(msg.call.id, card);
      chatLog.scrollTop = chatLog.scrollHeight;
      break;
    }

    case 'toolFinish': {
      const card = toolCardEls.get(msg.callId);
      if (card) {
        card.classList.remove('running');
        const badge = card.querySelector('.tool-badge');
        if (badge) {
          badge.textContent = '✓ Done';
          badge.className = 'tool-badge done';
        }
        if (msg.diff && !card.querySelector('.diff-box')) {
          card.appendChild(renderDiffBox(msg.diff));
        } else if (!msg.diff) {
          const status = document.createElement('div');
          status.className = 'tool-args';
          status.textContent = String(msg.result).slice(0, 260);
          card.appendChild(status);
        }
      }
      break;
    }

    case 'generationEnd':
      generating = false;
      sendBtn.innerHTML = SEND_ICON;
      sendBtn.title = 'Send message';
      stopTimer();
      expressProgressBar.classList.add('hidden');
      currentAssistantEl = null;
      currentAssistantRaw = '';
      currentThinkEl = null;
      currentThinkBody = null;
      break;

    case 'info':
      appendMessage('info', msg.message);
      break;

    case 'error':
      appendMessage('error', msg.message);
      break;
  }
});

vscode.postMessage({ type: 'ready' });
