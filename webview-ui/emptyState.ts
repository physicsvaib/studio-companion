export interface LanguagePreset {
  id: string;
  label: string;
  suggestions: Array<{ label: string; prompt: string }>;
}

const LANGUAGE_PRESETS: LanguagePreset[] = [
  {
    id: 'typescript',
    label: 'TypeScript / JS',
    suggestions: [
      { label: 'Explain open file', prompt: 'Explain what the active file does and highlight any potential issues.' },
      { label: 'Find bugs', prompt: 'Review the active file for bugs, edge cases, and async/null handling gaps.' },
      { label: 'Write Vitest/Jest tests', prompt: 'Write unit tests for the active TypeScript/JavaScript file.' },
      { label: 'Refactor & type-safe', prompt: 'Refactor the active file for cleaner modularity and strict TypeScript types.' },
    ],
  },
  {
    id: 'python',
    label: 'Python',
    suggestions: [
      { label: 'Explain open file', prompt: 'Explain what the active Python file does and its data flow.' },
      { label: 'Find bugs', prompt: 'Review the active Python file for edge cases, exceptions, and performance issues.' },
      { label: 'Write pytest tests', prompt: 'Write pytest unit tests for the active Python module.' },
      { label: 'Add type hints', prompt: 'Refactor the active Python file with clean type hints and docstrings.' },
    ],
  },
  {
    id: 'rust',
    label: 'Rust',
    suggestions: [
      { label: 'Explain ownership/flow', prompt: 'Explain the ownership, lifetimes, and logic in the active Rust file.' },
      { label: 'Review safety & errors', prompt: 'Check the active Rust file for unwrap() risks, Result handling, and edge cases.' },
      { label: 'Write cargo tests', prompt: 'Write #[cfg(test)] unit tests for the active Rust module.' },
      { label: 'Idiomatic refactor', prompt: 'Refactor the active Rust code to be more idiomatic and modular.' },
    ],
  },
  {
    id: 'go',
    label: 'Go',
    suggestions: [
      { label: 'Explain package/file', prompt: 'Explain what the active Go file does and how errors/goroutines are handled.' },
      { label: 'Find concurrency bugs', prompt: 'Review the active Go file for race conditions, nil checks, and error wrapping.' },
      { label: 'Write table tests', prompt: 'Write idiomatic Go table-driven unit tests for the active file.' },
      { label: 'Simplify interfaces', prompt: 'Refactor the active Go file into smaller, cohesive functions.' },
    ],
  },
  {
    id: 'java',
    label: 'Java',
    suggestions: [
      { label: 'Explain class/service', prompt: 'Explain the responsibilities and dependencies of the active Java class.' },
      { label: 'Find bugs & NPEs', prompt: 'Review the active Java file for null safety, resource leaks, and edge cases.' },
      { label: 'Write JUnit tests', prompt: 'Write JUnit 5 unit tests for the active Java class.' },
      { label: 'SOLID refactor', prompt: 'Refactor the active Java class following SOLID principles.' },
    ],
  },
  {
    id: 'cpp',
    label: 'C / C++',
    suggestions: [
      { label: 'Explain & memory check', prompt: 'Explain the active C/C++ file and check for memory leaks or UB.' },
      { label: 'Find bugs', prompt: 'Review the active C/C++ file for pointer safety, bounds, and resource cleanup.' },
      { label: 'Write unit tests', prompt: 'Write unit tests for the active C/C++ module.' },
      { label: 'Modernize RAII', prompt: 'Refactor the active C/C++ code for cleaner RAII and modularity.' },
    ],
  },
  {
    id: 'general',
    label: 'General',
    suggestions: [
      { label: 'Explain open file', prompt: 'Explain what the active file does and highlight any potential issues.' },
      { label: 'Find bugs', prompt: 'Review the active file for bugs, edge cases, and error handling gaps.' },
      { label: 'Write tests', prompt: 'Write comprehensive unit tests for the active file.' },
      { label: 'Refactor', prompt: 'Refactor the active file to improve clarity and maintainability.' },
    ],
  },
];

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
  } catch {
    // Ignore storage restriction
  }
}

export function renderEmptyState(
  chatLog: HTMLElement,
  onSelectPrompt: (prompt: string) => void
): void {
  const currentLang = getSavedLanguage();
  const preset =
    LANGUAGE_PRESETS.find((p) => p.id === currentLang) || LANGUAGE_PRESETS[0];

  const wrap = document.createElement('div');
  wrap.className = 'empty-state';

  const badge = document.createElement('div');
  badge.className = 'empty-badge';
  badge.textContent = 'AI · LOCAL';

  const title = document.createElement('div');
  title.className = 'empty-title';
  title.textContent = 'Studio Companion';

  const sub = document.createElement('div');
  sub.className = 'empty-sub';
  sub.innerHTML =
    'Use <code>@file</code>, <code>#persona</code>, <code>/push</code>, paste or drop images, or switch to <strong>Express</strong>.';

  const langBar = document.createElement('div');
  langBar.className = 'lang-picker-row';

  const langLabel = document.createElement('span');
  langLabel.className = 'lang-picker-label';
  langLabel.textContent = 'What language are you working in?';

  const langSelect = document.createElement('select');
  langSelect.className = 'lang-picker-select';
  for (const p of LANGUAGE_PRESETS) {
    const opt = document.createElement('option');
    opt.value = p.id;
    opt.textContent = p.label;
    if (p.id === preset.id) opt.selected = true;
    langSelect.appendChild(opt);
  }
  langBar.append(langLabel, langSelect);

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

  langSelect.addEventListener('change', () => {
    const next =
      LANGUAGE_PRESETS.find((p) => p.id === langSelect.value) || LANGUAGE_PRESETS[0];
    setSavedLanguage(next.id);
    renderPills(next);
  });

  renderPills(preset);
  wrap.append(badge, title, sub, langBar, actions);
  chatLog.innerHTML = '';
  chatLog.appendChild(wrap);
}
