import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const read = (rel) => fs.readFileSync(path.resolve(rel), 'utf8');

test('providerSync.ts defines standard default ports and two-way sync helpers', () => {
  const src = read('src/core/config/providerSync.ts');
  assert.match(src, /ollama:\s*'http:\/\/localhost:11434'/);
  assert.match(src, /lmstudio:\s*'http:\/\/localhost:1234'/);
  assert.match(src, /vllm:\s*'http:\/\/localhost:8000'/);
  assert.match(src, /llamacpp:\s*'http:\/\/localhost:8080'/);
  assert.match(src, /export function resolveBaseUrlForProviderChange/);
  assert.match(src, /export function resolveProviderForUrlChange/);
});

test('two-way provider/baseUrl auto-sync is wired in both extension settings and VS Code config listener', () => {
  const sync = read('src/ui/sidebar/settingsSync.ts');
  const ext = read('src/extension.ts');
  assert.match(sync, /resolveBaseUrlForProviderChange/);
  assert.match(sync, /resolveProviderForUrlChange/);
  assert.match(ext, /resolveBaseUrlForProviderChange/);
  assert.match(ext, /resolveProviderForUrlChange/);
  assert.match(ext, /syncingProviderCfg/);
});
