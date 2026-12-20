import { createCodeBlockElement, escapeHtml } from './markdownCodeBlock';
import { renderMarkdownIncremental } from './markdownIncremental';
import type { IncrementalMarkdownState } from './markdownIncremental';

export { escapeHtml, renderMarkdownIncremental };
export type { IncrementalMarkdownState };

export interface MarkdownHooks {
  onInsertCode: (code: string) => void;
  onRunInTerminal: (command: string) => void;
}

export function formatInline(text: string): string {
  return escapeHtml(text)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
    .replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, '$1<a href="$2" target="_blank" rel="noopener noreferrer">$2</a>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>');
}

function isTableStart(lines: string[], idx: number): boolean {
  return lines[idx].trim().startsWith('|') && idx + 1 < lines.length && /^\|?[\s:|-]+\|/.test(lines[idx + 1].trim());
}

export function parseMarkdownBlock(md: string): DocumentFragment {
  const frag = document.createDocumentFragment();
  const lines = md.split('\n');
  let i = 0;

  while (i < lines.length) {
    const trimmed = lines[i].trim();
    if (!trimmed) { i++; continue; }
    if (/^([-*_]){3,}$/.test(trimmed)) { frag.appendChild(document.createElement('hr')); i++; continue; }

    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const h = document.createElement(`h${Math.min(4, headingMatch[1].length)}`);
      h.innerHTML = formatInline(headingMatch[2]);
      frag.appendChild(h);
      i++;
      continue;
    }

    if (isTableStart(lines, i)) {
      const parseRow = (r: string) => r.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
      const headers = parseRow(trimmed);
      i += 2;
      const wrap = document.createElement('div');
      wrap.className = 'md-table-wrap';
      const table = document.createElement('table');
      const trHead = document.createElement('tr');
      for (const h of headers) { const th = document.createElement('th'); th.innerHTML = formatInline(h); trHead.appendChild(th); }
      const thead = document.createElement('thead');
      thead.appendChild(trHead);
      const tbody = document.createElement('tbody');
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        const cells = parseRow(lines[i++]);
        const tr = document.createElement('tr');
        for (let c = 0; c < headers.length; c++) { const td = document.createElement('td'); td.innerHTML = formatInline(cells[c] || ''); tr.appendChild(td); }
        tbody.appendChild(tr);
      }
      table.append(thead, tbody); wrap.appendChild(table); frag.appendChild(wrap);
      continue;
    }

    if (trimmed.startsWith('>')) {
      const bq = document.createElement('blockquote');
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) quoteLines.push(lines[i++].trim().replace(/^>\s?/, ''));
      bq.innerHTML = quoteLines.map(formatInline).join('<br>'); frag.appendChild(bq);
      continue;
    }

    if (/^[-*+]\s+/.test(trimmed) || /^\d+\.\s+/.test(trimmed)) {
      const isOrdered = /^\d+\.\s+/.test(trimmed);
      const list = document.createElement(isOrdered ? 'ol' : 'ul');
      const re = isOrdered ? /^\d+\.\s+/ : /^[-*+]\s+/;
      while (i < lines.length && re.test(lines[i].trim())) { const li = document.createElement('li'); li.innerHTML = formatInline(lines[i++].trim().replace(re, '')); list.appendChild(li); }
      frag.appendChild(list);
      continue;
    }

    const paraLines: string[] = [];
    while (i < lines.length && lines[i].trim() && !isTableStart(lines, i) && !/^(#{1,4}\s+|[-*+]\s+|\d+\.\s+|>|([-*_]){3,}$)/.test(lines[i].trim())) paraLines.push(lines[i++]);
    if (paraLines.length === 0) paraLines.push(lines[i++]);
    const p = document.createElement('p');
    p.innerHTML = paraLines.map(formatInline).join('<br>'); frag.appendChild(p);
  }
  return frag;
}

export function renderMarkdown(el: HTMLElement, raw: string, hooks: MarkdownHooks): void {
  const parts = raw.split(/```([\w.-]*)[ \t]*\r?\n([\s\S]*?)```/g);
  el.innerHTML = '';
  for (let i = 0; i < parts.length; i += 3) {
    if (parts[i]?.trim()) el.appendChild(parseMarkdownBlock(parts[i]));
    if (i + 2 < parts.length) el.appendChild(createCodeBlockElement(parts[i + 1] || 'code', parts[i + 2], hooks));
  }
}
