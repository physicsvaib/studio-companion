import type { MarkdownHooks } from './markdown';

const CLI_LANGS = new Set([
  'bash', 'sh', 'zsh', 'shell', 'fish', 'powershell', 'ps1', 'cmd', 'bat', 'console', 'terminal',
]);

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function createCodeBlockElement(
  lang: string,
  code: string,
  hooks: MarkdownHooks
): HTMLElement {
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

  const runBtn = document.createElement('button');
  runBtn.className = 'btn primary mini';
  runBtn.textContent = '▶ Run';
  runBtn.title = 'Run in secondary VS Code terminal';
  runBtn.onclick = () => hooks.onRunInTerminal(code);

  actions.append(copyBtn, runBtn);

  if (!CLI_LANGS.has(lang.trim().toLowerCase())) {
    const insertBtn = document.createElement('button');
    insertBtn.className = 'btn secondary mini';
    insertBtn.textContent = 'Insert';
    insertBtn.onclick = () => hooks.onInsertCode(code);
    actions.appendChild(insertBtn);
  }

  header.appendChild(actions);

  const pre = document.createElement('pre');
  pre.textContent = code;

  block.append(header, pre);
  return block;
}
