import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const read = (rel) => fs.readFileSync(path.resolve(rel), 'utf8');

function walkTs(dir) {
  const out = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) out.push(...walkTs(full));
    else if (ent.name.endsWith('.ts')) out.push(full);
  }
  return out;
}

test('core, storage, llm, mcp, personas, pipelines, and engine context/loop have zero vscode imports', () => {
  const dirs = [
    'src/core',
    'src/infra/storage',
    'src/infra/llm',
    'src/infra/mcp',
    'src/personas',
    'src/pipelines',
    'src/engine/context',
    'src/engine/loop',
    'src/engine/modes/auto',
    'src/engine/modes/harness',
  ];
  for (const d of dirs) {
    for (const f of walkTs(path.resolve(d))) {
      assert.doesNotMatch(fs.readFileSync(f, 'utf8'), /from 'vscode'/, `Unexpected vscode import in ${f}`);
    }
  }
  for (const f of [
    'src/tools/tools.ts',
    'src/tools/readTools.ts',
    'src/tools/lspTools.ts',
    'src/tools/gitTools.ts',
    'src/tools/gitSelfChanges.ts',
    'src/tools/fileSnapshots.ts',
    'src/tools/snapshotDiff.ts',
  ]) {
    assert.doesNotMatch(read(f), /from 'vscode'/, `Unexpected vscode import in ${f}`);
  }
  assert.match(read('src/extension.ts'), /setRuntimeHost\(createVscodeRuntimeHost/);
});

test('webview-ui/transport.ts supports both VS Code and WebSocket transport', () => {
  const t = read('webview-ui/transport.ts');
  assert.match(t, /createVsCodeTransport/);
  assert.match(t, /createWebSocketTransport/);
  assert.match(read('webview-ui/main.ts'), /resolveClientTransport/);
});
