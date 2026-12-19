import { renderMarkdown } from './markdown';
import type { MarkdownHooks } from './markdown';

export interface IncrementalMarkdownState {
  committedLen: number;
  committedHost: HTMLDivElement | null;
  tailHost: HTMLDivElement | null;
}

export function renderMarkdownIncremental(
  el: HTMLElement,
  raw: string,
  hooks: MarkdownHooks,
  state: IncrementalMarkdownState
): void {
  if (!state.committedHost || !state.tailHost) {
    el.innerHTML = '';
    state.committedHost = document.createElement('div');
    state.tailHost = document.createElement('div');
    el.append(state.committedHost, state.tailHost);
  }
  const rest = raw.slice(state.committedLen);
  const splitIdx = rest.lastIndexOf('\n\n');
  if (splitIdx > 0) {
    const candidate = raw.slice(0, state.committedLen + splitIdx + 2);
    const fenceCount = (candidate.match(/```/g) || []).length;
    if (fenceCount % 2 === 0) {
      const chunk = raw.slice(state.committedLen, state.committedLen + splitIdx + 2);
      const fragWrap = document.createElement('div');
      renderMarkdown(fragWrap, chunk, hooks);
      while (fragWrap.firstChild) state.committedHost.appendChild(fragWrap.firstChild);
      state.committedLen += splitIdx + 2;
    }
  }
  renderMarkdown(state.tailHost, raw.slice(state.committedLen), hooks);
}
