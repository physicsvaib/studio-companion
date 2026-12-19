import { resolveAutocompleteMatch, resolveInsertedToken } from './autocompleteMatch';
import { AutocompleteMode, PersonaItem, SlashItem, renderAutocompleteMenu } from './autocompleteMenuDom';

export type { PersonaItem, SlashItem };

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
  let atMenuMode: AutocompleteMode = null;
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
    const inserted = resolveInsertedToken(atMenuMode, idx, slashMatches, hashMatches, atMatches, onAttachPath);
    if (!inserted) return;
    const val = promptInput.value;
    const before = val.slice(0, atTokenRange.start);
    const after = val.slice(atTokenRange.end);
    promptInput.value = `${before}${inserted}${after}`;
    const nextCaret = before.length + inserted.length;
    promptInput.setSelectionRange(nextCaret, nextCaret);
    promptInput.focus();
    onResize();
    hide();
  };

  const render = () =>
    renderAutocompleteMenu({ atMenu, mode: atMenuMode, selectedIndex: atSelectedIndex, slashMatches, hashMatches, atMatches, onSelect: selectAtMatch });

  const update = () => {
    const caret = promptInput.selectionStart ?? promptInput.value.length;
    const match = resolveAutocompleteMatch(promptInput.value.slice(0, caret), caret, slashCommands, personas, workspaceFiles);
    if (!match) return hide();
    atMenuMode = match.mode;
    atTokenRange = match.range;
    slashMatches = match.slashMatches;
    hashMatches = match.hashMatches;
    atMatches = match.atMatches;
    atSelectedIndex = 0;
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
