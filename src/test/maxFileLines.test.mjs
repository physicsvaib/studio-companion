import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();

test('maxFileLines setting (default 100) is wired across package.json, schema, config, and settings UI', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  const allProps = Object.assign({}, ...pkg.contributes.configuration.map((c) => c.properties));
  assert.equal(allProps['studioCompanion.maxFileLines']?.default, 100);
  assert.equal(allProps['studioCompanion.maxFileLines']?.minimum, 20);
  assert.equal(allProps['studioCompanion.maxFileLines']?.maximum, 2000);

  const schema = fs.readFileSync(path.join(root, 'src/core/config/settingsSchema.ts'), 'utf8');
  assert.match(schema, /key:\s*'maxFileLines'[\s\S]*?defaultValue:\s*100/);

  const cfgTypes = fs.readFileSync(path.join(root, 'src/core/config/contextConfigTypes.ts'), 'utf8');
  assert.match(cfgTypes, /DEFAULT_MAX_FILE_LINES\s*=\s*100/);
  assert.match(cfgTypes, /resolveMaxFileLines/);

  const html = fs.readFileSync(path.join(root, 'src/ui/sidebar/settingsHtml.ts'), 'utf8');
  assert.match(html, /id="settingMaxFileLines"/);

  const panel = fs.readFileSync(path.join(root, 'webview-ui/settingsPanel.ts'), 'utf8');
  assert.match(panel, /settingMaxFileLines[\s\S]*?maxFileLines/);

  const sync = fs.readFileSync(path.join(root, 'src/ui/sidebar/settingsSync.ts'), 'utf8');
  assert.match(sync, /maxFileLines:\s*cfg\.get<number>\('maxFileLines'\)\s*\?\?\s*100/);
});

test('fileLimitGuard and tools.ts enforce configurable maxFileLines on code files', () => {
  const guard = fs.readFileSync(path.join(root, 'src/core/permissions/fileLimitGuard.ts'), 'utf8');
  assert.match(guard, /getEffectiveMaxFileLines/);
  assert.match(guard, /checkFileLineLimit/);
  assert.match(guard, /\.studio_companion\//);

  const tools = fs.readFileSync(path.join(root, 'src/tools/tools.ts'), 'utf8');
  assert.equal((tools.match(/checkFileLineLimit\(/g) || []).length, 3);
});

test('all coding mode prompts inject the dynamic maxFileLines rule', () => {
  for (const rel of [
    'src/engine/context/systemPrompt.ts',
    'src/engine/modes/auto/autoStateMachine.ts',
    'src/engine/modes/probe/probeStateMachine.ts',
    'src/engine/modes/express/expressPlanner.ts',
    'src/engine/modes/harness/harnessPrompts.ts',
  ]) {
    const src = fs.readFileSync(path.join(root, rel), 'utf8');
    assert.match(src, /getEffectiveMaxFileLines/, `missing getEffectiveMaxFileLines in ${rel}`);
  }
});
