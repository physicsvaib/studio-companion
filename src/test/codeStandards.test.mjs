import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '../..');

function collectTsFiles(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectTsFiles(full));
    } else if (entry.name.endsWith('.ts')) {
      results.push(full);
    }
  }
  return results;
}

test('src and webview-ui adhere to line-limit, zero-comment, and no-shortcut rules', () => {
  const files = [
    ...collectTsFiles(path.join(rootDir, 'src')),
    ...collectTsFiles(path.join(rootDir, 'webview-ui')),
  ];
  assert.ok(files.length > 0);

  const allowRuleLiteral = new Set([
    path.join('src', 'core', 'permissions', 'codeQualityGuard.ts'),
    path.join('src', 'engine', 'context', 'systemPrompt.ts'),
  ]);

  const overLimit = [];
  const withComments = [];
  const emptyCatches = [];
  const lintBypasses = [];

  for (const file of files) {
    const rel = path.relative(rootDir, file);
    const text = fs.readFileSync(file, 'utf8');
    const lines = text.split('\n');
    if (lines.length - (lines[lines.length - 1] === '' ? 1 : 0) > 100) {
      overLimit.push(`${rel} (${lines.length})`);
    }
    for (let i = 0; i < lines.length; i++) {
      const trimmed = lines[i].trim();
      if (trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*')) {
        withComments.push(`${rel}:${i + 1}`);
      }
      if (!allowRuleLiteral.has(rel) && /(eslint-disable|@ts-ignore|@ts-expect-error|@ts-nocheck)/.test(lines[i])) {
        lintBypasses.push(`${rel}:${i + 1}`);
      }
    }
    if (/catch\s*(?:\([^)]*\))?\s*\{\s*\}/.test(text)) {
      emptyCatches.push(rel);
    }
  }

  assert.deepEqual(overLimit, [], `Files over 100 lines: ${overLimit.join(', ')}`);
  assert.deepEqual(withComments, [], `Files with comments: ${withComments.join(', ')}`);
  assert.deepEqual(emptyCatches, [], `Files with empty catch blocks: ${emptyCatches.join(', ')}`);
  assert.deepEqual(lintBypasses, [], `Files with lint/type bypasses: ${lintBypasses.join(', ')}`);
});
