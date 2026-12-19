export interface PersonaItem {
  id: string;
  name: string;
  description: string;
}

export interface SlashItem {
  cmd: string;
  description: string;
}

export type AutocompleteMode = 'at' | 'hash' | 'slash' | null;

function appendMenuItem(
  atMenu: HTMLElement,
  idx: number,
  selectedIndex: number,
  leftText: string,
  rightText: string | undefined,
  onSelect: (idx: number) => void
): void {
  const item = document.createElement('button');
  item.type = 'button';
  item.className = `at-item${idx === selectedIndex ? ' active' : ''}`;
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
  item.addEventListener('mousedown', (ev) => {
    ev.preventDefault();
    onSelect(idx);
  });
  atMenu.appendChild(item);
}

export function renderAutocompleteMenu(opts: {
  atMenu: HTMLElement;
  mode: AutocompleteMode;
  selectedIndex: number;
  slashMatches: SlashItem[];
  hashMatches: PersonaItem[];
  atMatches: string[];
  onSelect: (idx: number) => void;
}): void {
  const { atMenu, mode, selectedIndex, slashMatches, hashMatches, atMatches, onSelect } = opts;
  atMenu.innerHTML = '';
  const total = mode === 'hash' ? hashMatches.length : mode === 'slash' ? slashMatches.length : atMatches.length;
  if (total === 0) {
    atMenu.classList.add('hidden');
    return;
  }
  if (mode === 'slash') {
    slashMatches.forEach((sc, idx) => appendMenuItem(atMenu, idx, selectedIndex, sc.cmd.trim(), sc.description, onSelect));
  } else if (mode === 'hash') {
    hashMatches.forEach((p, idx) => appendMenuItem(atMenu, idx, selectedIndex, `#${p.id}`, p.description || p.name, onSelect));
  } else {
    atMatches.forEach((fp, idx) => {
      const slash = fp.lastIndexOf('/');
      appendMenuItem(atMenu, idx, selectedIndex, slash >= 0 ? fp.slice(slash + 1) : fp, slash >= 0 ? fp.slice(0, slash) : undefined, onSelect);
    });
  }
  atMenu.classList.remove('hidden');
  (atMenu.querySelector('.at-item.active') as HTMLElement | null)?.scrollIntoView({ block: 'nearest' });
}
