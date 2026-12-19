import type { ModelItem } from './types';
import type { WebviewUiRefs } from './webviewTypes';

export function renderModelSelector(
  refs: WebviewUiRefs,
  statusDot: HTMLSpanElement,
  list: ModelItem[],
  selectedId?: string
): void {
  const options = list.length
    ? list.map((m) => {
        const o = document.createElement('option');
        o.value = m.id;
        o.textContent = m.id;
        return o;
      })
    : [Object.assign(document.createElement('option'), { value: '', textContent: 'No models found' })];
  refs.modelSelect.replaceChildren(...options);
  if (selectedId && list.some((m) => m.id === selectedId)) refs.modelSelect.value = selectedId;
  const sel = list.find((m) => m.id === refs.modelSelect.value);
  statusDot.className = `dot ${sel?.state === 'loaded' ? 'loaded' : 'unloaded'}`;
  refs.loadBtn.textContent = sel?.state === 'loaded' ? 'Unload' : 'Load';
  refs.loadBtn.disabled = !sel;
}
