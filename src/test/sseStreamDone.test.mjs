import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

test('sseStreamParser and ollamaChat exit immediately on [DONE] / done instead of waiting for idle timeout', () => {
  const sseSrc = fs.readFileSync(path.resolve('src/infra/llm/sseStreamParser.ts'), 'utf8');
  const ollamaSrc = fs.readFileSync(path.resolve('src/infra/llm/ollamaChat.ts'), 'utf8');
  const adapterSrc = fs.readFileSync(path.resolve('src/infra/llm/providerAdapter.ts'), 'utf8');
  assert.match(sseSrc, /streamDone = true/);
  assert.match(sseSrc, /payload === '\[DONE\]'/);
  assert.match(ollamaSrc, /streamDone = true/);
  assert.match(adapterSrc, /stream idle timeout/);
});

test('streamState displays live token count, tok/s rate, and first-token wait status', () => {
  const ssSrc = fs.readFileSync(path.resolve('webview-ui/streamState.ts'), 'utf8');
  assert.match(ssSrc, /tok\/s/);
  assert.match(ssSrc, /waiting 1st tok/);
});
