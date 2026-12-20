export type MdNode =
  | { type: 'fenced_code'; lang: string; value: string } | { type: 'table' } | { type: 'thematic_break' }
  | { type: 'heading'; depth: number; children: MdNode[] } | { type: 'blockquote'; children: MdNode[] }
  | { type: 'list_item'; children: MdNode[] } | { type: 'paragraph'; children: MdNode[] }
  | { type: 'code_span'; value: string } | { type: 'image'; alt: string }
  | { type: 'link'; children: MdNode[] } | { type: 'emphasis'; children: MdNode[] }
  | { type: 'text'; value: string };

const FENCE_RE = /^\s{0,3}(`{3,}|~{3,})\s*([^\s`]*)/;
const HEADING_RE = /^\s{0,3}(#{1,6})\s+(.+?)\s*#*$/;
const BREAK_RE = /^\s{0,3}(?:(\*\s*){3,}|(-\s*){3,}|(_\s*){3,})$/;
const QUOTE_RE = /^\s{0,3}>\s?(.*)$/;
const LIST_RE = /^\s*(?:[-*+•]|\d+[.)])\s+(.+)$/;
const TABLE_SEP_RE = /^\s*\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)+\|?\s*$/;

function isBlockStart(line: string, nextLine: string): boolean {
  return FENCE_RE.test(line) || HEADING_RE.test(line) || BREAK_RE.test(line) || QUOTE_RE.test(line) || LIST_RE.test(line) || (line.includes('|') && TABLE_SEP_RE.test(nextLine));
}

function findClosing(input: string, start: number, delim: string): number {
  for (let idx = start; idx < input.length;) {
    const found = input.indexOf(delim, idx);
    if (found === -1) return -1;
    if (input[found - 1] !== '\\') return found;
    idx = found + delim.length;
  }
  return -1;
}

export function parseInlines(input: string): MdNode[] {
  const nodes: MdNode[] = [];
  let buf = '';
  let i = 0;
  const flush = () => { if (buf) { nodes.push({ type: 'text', value: buf }); buf = ''; } };
  while (i < input.length) {
    const rest = input.slice(i);
    if (rest[0] === '`') {
      const tickLen = rest.match(/^`+/)![0].length;
      const delim = '`'.repeat(tickLen);
      const end = input.indexOf(delim, i + tickLen);
      if (end !== -1) { flush(); nodes.push({ type: 'code_span', value: input.slice(i + tickLen, end).trim() }); i = end + tickLen; continue; }
    }
    const skip = rest.match(/^https?:\/\/[^\s)>,]+/) || rest.match(/^<\/?[A-Za-z][A-Za-z0-9-]*(?:\s[^>]*)?\/?>/);
    if (skip) { flush(); i += skip[0].length; continue; }
    const img = rest.startsWith('![') ? rest.match(/^!\[([^\]]*)\]\([^)]*\)/) : null;
    if (img) { flush(); if (img[1].trim()) nodes.push({ type: 'image', alt: img[1].trim() }); i += img[0].length; continue; }
    const link = rest[0] === '[' ? rest.match(/^\[([^\]]+)\]\([^)]*\)/) : null;
    if (link) { flush(); nodes.push({ type: 'link', children: parseInlines(link[1]) }); i += link[0].length; continue; }
    const delim = rest.startsWith('**') ? '**' : rest.startsWith('__') ? '__' : rest.startsWith('~~') ? '~~' : (rest[0] === '*' || (rest[0] === '_' && !/[A-Za-z0-9]/.test(input[i - 1] || ''))) ? rest[0] : '';
    if (delim) {
      const end = findClosing(input, i + delim.length, delim);
      if (end > i + delim.length && (delim !== '_' || !/[A-Za-z0-9]/.test(input[end + 1] || ''))) {
        flush(); nodes.push({ type: 'emphasis', children: parseInlines(input.slice(i + delim.length, end)) }); i = end + delim.length; continue;
      }
    }
    if (input[i] === '\\' && i + 1 < input.length) { buf += input[i + 1]; i += 2; continue; }
    buf += input[i++];
  }
  flush();
  return nodes;
}

export function parseMarkdown(text: string): MdNode[] {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const blocks: MdNode[] = [];
  for (let i = 0; i < lines.length;) {
    const line = lines[i];
    if (!line.trim()) { i += 1; continue; }
    const fence = line.match(FENCE_RE);
    if (fence) {
      const marker = fence[1][0].repeat(fence[1].length);
      const body: string[] = [];
      for (i += 1; i < lines.length && !lines[i].trimStart().startsWith(marker); i++) body.push(lines[i]);
      if (i < lines.length) i += 1;
      blocks.push({ type: 'fenced_code', lang: fence[2] || '', value: body.join('\n') }); continue;
    }
    if (BREAK_RE.test(line)) { blocks.push({ type: 'thematic_break' }); i += 1; continue; }
    const head = line.match(HEADING_RE);
    if (head) { blocks.push({ type: 'heading', depth: head[1].length, children: parseInlines(head[2]) }); i += 1; continue; }
    if (line.includes('|') && i + 1 < lines.length && TABLE_SEP_RE.test(lines[i + 1])) {
      for (i += 2; i < lines.length && lines[i].trim() && lines[i].includes('|'); i++);
      blocks.push({ type: 'table' }); continue;
    }
    if (QUOTE_RE.test(line)) {
      const quoted: string[] = [];
      while (i < lines.length) { const q = lines[i].match(QUOTE_RE); if (!q) break; quoted.push(q[1]); i += 1; }
      blocks.push({ type: 'blockquote', children: parseMarkdown(quoted.join('\n')) }); continue;
    }
    const item = line.match(LIST_RE);
    if (item) { blocks.push({ type: 'list_item', children: parseInlines(item[1]) }); i += 1; continue; }
    const para: string[] = [line.trim()];
    for (i += 1; i < lines.length && lines[i].trim() && !isBlockStart(lines[i], lines[i + 1] || ''); i++) para.push(lines[i].trim());
    blocks.push({ type: 'paragraph', children: parseInlines(para.join(' ')) });
  }
  return blocks;
}
