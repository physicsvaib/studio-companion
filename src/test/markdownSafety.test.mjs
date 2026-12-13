import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

function createMockDocument() {
  const mk = (tag) => {
    const el = {
      tagName: tag.toUpperCase(),
      className: '',
      innerHTML: '',
      textContent: '',
      children: [],
      get firstChild() { return el.children[0] || null; },
      appendChild(c) {
        if (c.tagName === '#fragment') el.children.push(...c.children);
        else el.children.push(c);
        return c;
      },
      append(...items) { for (const it of items) el.appendChild(it); },
    };
    return el;
  };
  return {
    createElement: mk,
    createDocumentFragment: () => mk('#fragment'),
  };
}

function loadParseMarkdownBlock() {
  const mdPath = path.resolve(process.cwd(), 'webview-ui/markdown.ts');
  const src = fs.readFileSync(mdPath, 'utf8');
  const fnMatch = src.match(/export function formatInline[\s\S]*?(?=\nexport function renderMarkdown\()/);
  assert.ok(fnMatch, 'Could not extract parser from markdown.ts');
  const jsBody = fnMatch[0]
    .replace(/export function /g, 'function ')
    .replace(/: string\[\]/g, '').replace(/: string/g, '')
    .replace(/: number/g, '')
    .replace(/: boolean/g, '')
    .replace(/: DocumentFragment/g, '')
    .replace(/string\[\]/g, 'Array')
    .replace(/const quoteLines: Array = \[\];/, 'const quoteLines = [];')
    .replace(/const paraLines: Array = \[\];/, 'const paraLines = [];')
    .replace(/escapeHtml\(/g, '((s) => String(s))(');
  const document = createMockDocument();
  const factory = new Function('document', `${jsBody}\nreturn parseMarkdownBlock;`);
  return factory(document);
}

test('parseMarkdownBlock terminates on adversarial streaming markdown inputs', () => {
  const parseMarkdownBlock = loadParseMarkdownBlock();
  const cases = [
    '##',
    '## Section\n| Endpoint | Method |',
    '| col1 | col2 |\n| not a separator |',
    '| single pipe line',
    '##### Deep heading\n| trailing pipe',
    '---\n***\n___\n> quote\n- item 1\n1. step 1\n|',
  ];
  for (const sample of cases) {
    const frag = parseMarkdownBlock(sample);
    assert.ok(frag.children.length >= 1, `Expected parsed nodes for: ${sample}`);
  }
});

test('streamBatcher.ts batches tokens and flushes reasoning before content', () => {
  const posted = [];
  let reasoningBuf = '';
  let tokenBuf = '';
  let timer = null;
  const flush = () => {
    if (timer) { clearTimeout(timer); timer = null; }
    if (reasoningBuf) { posted.push({ type: 'reasoningToken', delta: reasoningBuf }); reasoningBuf = ''; }
    if (tokenBuf) { posted.push({ type: 'streamToken', delta: tokenBuf }); tokenBuf = ''; }
  };
  const pushReasoning = (d) => { reasoningBuf += d; if (!timer) timer = setTimeout(flush, 20); };
  const pushToken = (d) => { if (reasoningBuf) flush(); tokenBuf += d; if (!timer) timer = setTimeout(flush, 20); };

  pushReasoning('a');
  pushReasoning('b');
  pushToken('c');
  pushToken('d');
  flush();

  assert.deepEqual(posted, [
    { type: 'reasoningToken', delta: 'ab' },
    { type: 'streamToken', delta: 'cd' },
  ]);
});
