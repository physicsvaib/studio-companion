import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

test('loadingCompanion settings and UI contracts are wired for facts, interactive, and insights modes', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  const uiProps = pkg.contributes.configuration[6].properties;
  assert.equal(uiProps['studioCompanion.enableLoadingGame'].type, 'boolean');
  assert.equal(uiProps['studioCompanion.enableLoadingGame'].default, true);
  assert.deepEqual(uiProps['studioCompanion.loadingGameMode'].enum, ['facts', 'interactive', 'insights']);

  const schema = fs.readFileSync(path.join(root, 'src/core/config/settingsSchema.ts'), 'utf8');
  assert.ok(schema.includes("key: 'enableLoadingGame'"));
  assert.ok(schema.includes("key: 'loadingGameMode'"));

  const settingsHtml = fs.readFileSync(path.join(root, 'src/ui/sidebar/settingsHtml.ts'), 'utf8');
  assert.ok(settingsHtml.includes('id="settingEnableLoadingGame"'));
  assert.ok(settingsHtml.includes('id="settingLoadingGameMode"'));
  assert.ok(settingsHtml.includes('value="insights"'));

  const webviewHtml = fs.readFileSync(path.join(root, 'src/ui/sidebar/webviewHtml.ts'), 'utf8');
  assert.ok(webviewHtml.includes('id="loadingGameCard"'));

  const loadingGame = fs.readFileSync(path.join(root, 'webview-ui/loadingGame.ts'), 'utf8');
  assert.ok(loadingGame.includes("'facts'"));
  assert.ok(loadingGame.includes("'interactive'"));
  assert.ok(loadingGame.includes("'insights'"));
  assert.ok(loadingGame.includes('refreshLoadingGame'));

  const backend = fs.readFileSync(path.join(root, 'src/engine/context/loadingCompanion.ts'), 'utf8');
  assert.ok(backend.includes('buildLocalLoadingPack'));
  assert.ok(backend.includes('buildLocalInsights'));
  assert.ok(backend.includes('Cargo.toml'));
  assert.ok(!backend.includes('Where does Studio Companion store'));
  assert.ok(!backend.includes('queues and injects as steering'));
  assert.ok(!backend.includes("from 'vscode'"));

  const filesMod = fs.readFileSync(path.join(root, 'src/engine/context/loadingCompanionFiles.ts'), 'utf8');
  assert.ok(filesMod.includes('extractFileSymbols'));
  assert.ok(filesMod.includes('Sorting / Partitioning'));

  const llmMod = fs.readFileSync(path.join(root, 'src/engine/context/loadingCompanionLlm.ts'), 'utf8');
  assert.ok(llmMod.includes('isStudioTrivia'));
  assert.ok(llmMod.includes('dedupeItems'));
  assert.ok(llmMod.includes('buildLocalLoadingPack(undefined, recentFiles)'));
});
