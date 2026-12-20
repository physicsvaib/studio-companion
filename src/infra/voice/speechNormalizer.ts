import { MdNode, parseMarkdown } from './markdownAst';

const ABBREV_MAP: Array<[RegExp, string]> = [
  [/\be\.g\.,?/gi, 'for example,'],
  [/\bi\.e\.,?/gi, 'that is,'],
  [/\betc\.(?=\s|$|[),;])/gi, 'and so on'],
  [/\bvs\.(?=\s|$)/gi, 'versus'],
  [/\bw\/o\b/gi, 'without'],
  [/\bw\/(?=\s|[a-z])/gi, 'with '],
  [/\bapprox\.(?=\s|\d)/gi, 'approximately'],
  [/\bcf\.(?=\s)/gi, 'compare'],
  [/\bAKA\b/g, 'also known as'],
  [/\bFYI\b/g, 'for your information'],
  [/\bTL;DR\b/gi, 'in short'],
];

const SYMBOL_MAP: Array<[RegExp, string]> = [
  [/->|=>|→/g, ' to '],
  [/!==|!=/g, ' not equal to '],
  [/===|==/g, ' equals '],
  [/&&/g, ' and '],
  [/\|\|/g, ' or '],
  [/\s*&\s*/g, ' and '],
  [/\s*\|\s*/g, ', '],
  [/\s*;\s*/g, '. '],
  [/\s+[—–-]{1,2}\s+/g, ', '],
  [/%/g, ' percent'],
  [/\s\+\s/g, ' plus '],
  [/[\[\]{}<>\\^@]/g, ' '],
  [/([A-Za-z0-9])\/([A-Za-z0-9])/g, '$1 or $2'],
];

function cleanTextLeaf(raw: string): string {
  let out = raw.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '');
  for (const [re, rep] of ABBREV_MAP) out = out.replace(re, rep);
  for (const [re, rep] of SYMBOL_MAP) out = out.replace(re, rep);
  return out.replace(/_/g, ' ').replace(/:\s+/g, ', ').replace(/:\s*$/g, '. ');
}

function renderInline(nodes: MdNode[]): string {
  return nodes.map((node) => {
    switch (node.type) {
      case 'text': return cleanTextLeaf(node.value);
      case 'code_span': return node.value.replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2');
      case 'image': return node.alt;
      case 'link':
      case 'emphasis': return renderInline(node.children);
      default: return '';
    }
  }).join('');
}

function renderBlocks(nodes: MdNode[]): string[] {
  const parts: string[] = [];
  for (const node of nodes) {
    if (node.type === 'fenced_code') parts.push('Code snippet shown in chat.');
    else if (node.type === 'blockquote') parts.push(...renderBlocks(node.children));
    else if (node.type === 'heading' || node.type === 'list_item' || node.type === 'paragraph') {
      const text = renderInline(node.children).trim();
      if (text) parts.push(/[.!?]$/.test(text) ? text : `${text}.`);
    }
  }
  return parts;
}

export function normalizeForSpeech(text: string): string {
  const ast = parseMarkdown(text);
  const out = renderBlocks(ast)
    .join(' ')
    .replace(/\(\s*\)/g, '')
    .replace(/\s*,\s*\./g, '.')
    .replace(/\.{2,}/g, '.')
    .replace(/,\s*,+/g, ',')
    .replace(/\s+([,.!?])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
  return out.slice(0, 700);
}
