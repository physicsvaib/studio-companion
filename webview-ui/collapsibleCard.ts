export interface CollapseState {
  isCollapsed: () => boolean;
  toggle: () => boolean;
  setCollapsed: (next: boolean) => void;
}

export function createCollapseState(initial = false): CollapseState {
  let collapsed = initial;
  return {
    isCollapsed: () => collapsed,
    toggle: () => { collapsed = !collapsed; return collapsed; },
    setCollapsed: (next: boolean) => { collapsed = next; },
  };
}

export function applyCollapsedState(el: HTMLElement, collapsed: boolean): void {
  el.classList.toggle('collapsed', collapsed);
}

export function collapseButtonMeta(collapsed: boolean): { label: string; title: string; expanded: string } {
  return {
    label: collapsed ? '+' : '—',
    title: collapsed ? 'Expand' : 'Minimize',
    expanded: String(!collapsed),
  };
}

export function createCollapseButton(collapsed: boolean, onToggle: () => void, extraClass = ''): HTMLButtonElement {
  const meta = collapseButtonMeta(collapsed);
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = extraClass ? `btn ghost mini ${extraClass}` : 'btn ghost mini';
  btn.title = meta.title;
  btn.textContent = meta.label;
  btn.setAttribute('aria-expanded', meta.expanded);
  btn.onclick = onToggle;
  return btn;
}

export function renderCollapseButtonHtml(collapsed: boolean, attr = ''): string {
  const meta = collapseButtonMeta(collapsed);
  const extraAttr = attr ? ` ${attr}` : '';
  return `<button type="button" class="btn ghost mini"${extraAttr} title="${meta.title}" aria-expanded="${meta.expanded}">${meta.label}</button>`;
}
