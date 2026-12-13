import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

function loadPromptHistoryFactory() {
  const p = path.resolve(process.cwd(), 'webview-ui/promptHistory.ts');
  const src = fs.readFileSync(p, 'utf8');
  const body = src
    .replace(/export interface PromptHistoryController[\s\S]*?\n\}\n/, '')
    .replace('export function createPromptHistory(', 'function createPromptHistory(')
    .replace(/: PromptHistoryController/g, '')
    .replace(/: Array<\{ type\?: string; text\?: string \}>/g, '')
    .replace(/: KeyboardEvent/g, '')
    .replace(/: HTMLTextAreaElement/g, '')
    .replace(/: \(val: string\) => void/g, '')
    .replace(/: string\[\]/g, '')
    .replace(/: string/g, '')
    .replace(/: boolean/g, '');
  return new Function(`${body}\nreturn createPromptHistory;`)();
}

test('createPromptHistory recalls previous prompts on ArrowUp and restores draft on ArrowDown', () => {
  const createPromptHistory = loadPromptHistoryFactory();
  const ph = createPromptHistory();
  ph.push('first prompt');
  ph.push('second prompt');

  const input = { value: 'unsent draft', selectionStart: 0, selectionEnd: 0 };
  let applied = '';
  const apply = (v) => { applied = v; input.value = v; input.selectionStart = v.length; input.selectionEnd = v.length; };
  const ev = (key) => ({ key, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, preventDefault() {} });

  assert.equal(ph.handleKeyDown(ev('ArrowUp'), input, apply), true);
  assert.equal(applied, 'second prompt');
  assert.equal(ph.handleKeyDown(ev('ArrowUp'), input, apply), true);
  assert.equal(applied, 'first prompt');
  assert.equal(ph.handleKeyDown(ev('ArrowDown'), input, apply), true);
  assert.equal(applied, 'second prompt');
  assert.equal(ph.handleKeyDown(ev('ArrowDown'), input, apply), true);
  assert.equal(applied, 'unsent draft');
});

test('streaming latency stays responsive (<= 20ms batching and normal render cadence)', () => {
  const batcherSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/engine/loop/streamBatcher.ts'), 'utf8');
  const streamSrc = fs.readFileSync(path.resolve(process.cwd(), 'webview-ui/streamState.ts'), 'utf8');

  const batchMatch = batcherSrc.match(/intervalMs\s*=\s*(\d+)/);
  assert.ok(batchMatch && Number(batchMatch[1]) <= 20, 'streamBatcher intervalMs must stay <= 20ms');

  const renderMatch = streamSrc.match(/tailLen\s*>\s*\d+\s*\?\s*(\d+)\s*:\s*(\d+)/);
  assert.ok(renderMatch && Number(renderMatch[2]) <= 20, 'streamState normal render delay must stay <= 20ms');
});
