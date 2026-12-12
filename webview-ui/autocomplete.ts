import { SMART_MENTIONS, matchWorkspaceFiles } from './autocompleteMatch';

export interface PersonaItem {
  id: string;
  name: string;
  description: string;
}

export interface SlashItem {
  cmd: string;
  description: string;
}

export interface AutocompleteController {
  isOpen(): boolean;
  hide(): void;
  update(): void;
  handleKeyDown(e: KeyboardEvent): boolean;
  setWorkspaceFiles(files: string[]): void;
  setPersonas(personas: PersonaItem[]): void;
}

export function createAutocompleteController(opts: {
  atMenu: HTMLElement;
  promptInput: HTMLTextAreaElement;
  slashCommands: SlashItem[];
  onResize: () => void;
  onAttachPath: (filePath: string) => void;
}): AutocompleteController {
  const { atMenu, promptInput, slashCommands, onResize, onAttachPath } = opts;
  let workspaceFiles: string[] = [];
  let personas: PersonaItem[] = [];
  let atMenuMode: 'at' | 'hash' | 'slash' | null = null;
  let atMatches: string[] = [];
  let hashMatches: PersonaItem[] = [];
  let slashMatches: SlashItem[] = [];
  let atSelectedIndex = 0;
  let atTokenRange: { start: number; end: number } | null = null;

  const getActiveMenuLength = () =>
    atMenuMode === 'hash' ? hashMatches.length : atMenuMode === 'slash' ? slashMatches.length : atMatches.length;

  const hide = () => {
    atMenu.classList.add('hidden');
    atMenu.innerHTML = '';
    atMenuMode = null;
    atMatches = [];
    hashMatches = [];
    slashMatches = [];
    atTokenRange = null;
    atSelectedIndex = 0;
  };

  const selectAtMatch = (idx: number) => {
    if (!atTokenRange) return;
    const val = promptInput.value;
    const before = val.slice(0, atTokenRange.start);
    const after = val.slice(atTokenRange.end);
    let inserted = '';
    if (atMenuMode === 'slash') {
      const chosen = slashMatches[idx];
      if (!chosen) return;
      inserted = chosen.cmd;
    } else if (atMenuMode === 'hash') {
      const chosen = hashMatches[idx];
      if (!chosen) return;
      inserted = `#${chosen.id} `;
    } else {
      const chosen = atMatches[idx];
      if (!chosen) return;
      inserted = `@${chosen} `;
      if (!SMART_MENTIONS.includes(chosen)) onAttachPath(chosen);
    }
    promptInput.value = `${before}${inserted}${after}`;
    const nextCaret = before.length + inserted.length;
    promptInput.setSelectionRange(nextCaret, nextCaret);
    promptInput.focus();
    onResize();
    hide();
  };

  const render = () => {
    atMenu.innerHTML = '';
    if (getActiveMenuLength() === 0) {
      atMenu.classList.add('hidden');
      return;
    }
    const addItem = (idx: number, leftText: string, rightText?: string) => {
      const item = document.createElement('button');
      item.type = 'button';
      item.className = `at-item${idx === atSelectedIndex ? ' active' : ''}`;
      const left = document.createElement('span');
      left.className = 'at-item-name';
      left.textContent = leftText;
      item.appendChild(left);
      if (rightText) {
        const right = document.createElement('span');
        right.className = 'at-item-dir';
        right.textContent = rightText;
        item.appendChild(right);
      }
      item.addEventListener('mousedown', (ev) => { ev.preventDefault(); selectAtMatch(idx); });
      atMenu.appendChild(item);
    };
    if (atMenuMode === 'slash') slashMatches.forEach((sc, idx) => addItem(idx, sc.cmd.trim(), sc.description));
    else if (atMenuMode === 'hash') hashMatches.forEach((p, idx) => addItem(idx, `#${p.id}`, p.description || p.name));
    else atMatches.forEach((fp, idx) => {
      const slash = fp.lastIndexOf('/');
      addItem(idx, slash >= 0 ? fp.slice(slash + 1) : fp, slash >= 0 ? fp.slice(0, slash) : undefined);
    });
    atMenu.classList.remove('hidden');
    (atMenu.querySelector('.at-item.active') as HTMLElement | null)?.scrollIntoView({ block: 'nearest' });
  };

  const update = () => {
    const caret = promptInput.selectionStart ?? promptInput.value.length;
    const before = promptInput.value.slice(0, caret);

    if (before.startsWith('/') && !/\s/.test(before)) {
      const query = before.slice(1).toLowerCase();
      slashMatches = slashCommands.filter((s) => s.cmd.trim().slice(1).toLowerCase().startsWith(query));
      if (!slashMatches.length) return hide();
      atMenuMode = 'slash'; atTokenRange = { start: 0, end: caret }; atSelectedIndex = 0;
      return render();
    }
    const hashMatch = before.match(/(?:^|\s)#([^\s#]*)$/);
    if (hashMatch) {
      const q = hashMatch[1].toLowerCase();
      hashMatches = personas.filter((p) => !q || p.id.toLowerCase().includes(q) || p.name.toLowerCase().includes(q)).slice(0, 12);
      if (!hashMatches.length) return hide();
      atMenuMode = 'hash'; atTokenRange = { start: before.lastIndexOf('#'), end: caret }; atSelectedIndex = 0;
      return render();
    }
    const atMatch = before.match(/(?:^|\s)@([^\s@]*)$/);
    if (!atMatch) return hide();
    atMatches = matchWorkspaceFiles(workspaceFiles, atMatch[1], 12);
    if (!atMatches.length) return hide();
    atMenuMode = 'at'; atTokenRange = { start: before.lastIndexOf('@'), end: caret }; atSelectedIndex = 0;
    render();
  };

  return {
    isOpen: () => !atMenu.classList.contains('hidden') && getActiveMenuLength() > 0,
    hide,
    update,
    setWorkspaceFiles: (files) => { workspaceFiles = files; if (!atMenu.classList.contains('hidden')) update(); },
    setPersonas: (list) => { personas = list; if (!atMenu.classList.contains('hidden') && atMenuMode === 'hash') update(); },
    handleKeyDown: (e) => {
      const len = getActiveMenuLength();
      if (atMenu.classList.contains('hidden') || len === 0) return false;
      if (e.key === 'ArrowDown') { e.preventDefault(); atSelectedIndex = (atSelectedIndex + 1) % len; render(); return true; }
      if (e.key === 'ArrowUp') { e.preventDefault(); atSelectedIndex = (atSelectedIndex - 1 + len) % len; render(); return true; }
      if ((e.key === 'Enter' && !e.shiftKey) || e.key === 'Tab') { e.preventDefault(); selectAtMatch(atSelectedIndex); return true; }
      if (e.key === 'Escape') { e.preventDefault(); hide(); return true; }
      return false;
    },
  };
}
