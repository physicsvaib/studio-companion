import { LANGUAGE_PRESETS, LanguagePreset } from './emptyStatePresets';

export type { LanguagePreset };

const LANG_STORAGE_KEY = 'studioCompanion.preferredLanguage';

export function getSavedLanguage(): string {
  try {
    return window.localStorage.getItem(LANG_STORAGE_KEY) || 'typescript';
  } catch {
    return 'typescript';
  }
}

export function setSavedLanguage(langId: string): void {
  try {
    window.localStorage.setItem(LANG_STORAGE_KEY, langId);
  } catch (err) {
    console.warn('[emptyState] storage unavailable:', err);
  }
}

function createLanguagePicker(preset: LanguagePreset, onChange: (next: LanguagePreset) => void): HTMLDivElement {
  const langBar = document.createElement('div');
  langBar.className = 'lang-picker-row';
  const langLabel = document.createElement('span');
  langLabel.className = 'lang-picker-label';
  langLabel.textContent = 'Stack';

  const langSelect = document.createElement('select');
  langSelect.className = 'lang-picker-select';
  for (const p of LANGUAGE_PRESETS) {
    const opt = document.createElement('option');
    opt.value = p.id;
    opt.textContent = p.label;
    if (p.id === preset.id) opt.selected = true;
    langSelect.appendChild(opt);
  }
  langSelect.addEventListener('change', () => {
    const next = LANGUAGE_PRESETS.find((p) => p.id === langSelect.value) || LANGUAGE_PRESETS[0];
    setSavedLanguage(next.id);
    onChange(next);
  });
  langBar.append(langLabel, langSelect);
  return langBar;
}

export function renderEmptyState(
  chatLog: HTMLElement,
  onSelectPrompt: (prompt: string) => void
): void {
  const currentLang = getSavedLanguage();
  const preset = LANGUAGE_PRESETS.find((p) => p.id === currentLang) || LANGUAGE_PRESETS[0];

  const wrap = document.createElement('div');
  wrap.className = 'empty-state';

  const badge = document.createElement('div');
  badge.className = 'empty-badge';
  badge.textContent = 'LOCAL AI';

  const title = document.createElement('div');
  title.className = 'empty-title';
  title.textContent = 'Studio Companion';

  const sub = document.createElement('div');
  sub.className = 'empty-sub';
  sub.innerHTML = 'Use <code>@file</code>, <code>#persona</code>, <code>/push</code>, or drop images.';

  const actions = document.createElement('div');
  actions.className = 'empty-actions';

  const renderPills = (p: LanguagePreset) => {
    actions.innerHTML = '';
    for (const s of p.suggestions) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'quick-pill';
      btn.textContent = s.label;
      btn.setAttribute('data-prompt', s.prompt);
      btn.onclick = () => onSelectPrompt(s.prompt);
      actions.appendChild(btn);
    }
  };

  const langBar = createLanguagePicker(preset, renderPills);
  renderPills(preset);
  wrap.append(badge, title, sub, langBar, actions);
  chatLog.innerHTML = '';
  chatLog.appendChild(wrap);
}
