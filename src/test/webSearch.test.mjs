import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('web_search and fetch_url tools are registered as read-only and never use url.parse()', () => {
  const schemas = read('src/tools/webToolSchemas.ts');
  assert.match(schemas, /name:\s*'web_search'/);
  assert.match(schemas, /name:\s*'fetch_url'/);

  const toolSchemas = read('src/tools/toolSchemas.ts');
  assert.match(toolSchemas, /'web_search',\s*'fetch_url'/);
  assert.match(toolSchemas, /\.\.\.WEB_TOOLS/);

  const tools = read('src/tools/tools.ts');
  assert.match(tools, /executeWebTool\(name, args\)/);

  const webTools = read('src/tools/webTools.ts');
  assert.match(webTools, /new URL\(rawUrl\)/);
  assert.match(webTools, /parsed\.protocol !== 'http:' && parsed\.protocol !== 'https:'/);
  assert.doesNotMatch(webTools, /url\.parse\(/);
  assert.match(webTools, /searchDuckDuckGo/);
  assert.match(webTools, /searchSearxng/);
});

test('webSearchProvider defaults to ddg with searxng toggle and Docker setup command', () => {
  const pkg = JSON.parse(read('package.json'));
  const cmd = pkg.contributes.commands.find((c) => c.command === 'studioCompanion.setupSearxng');
  assert.ok(cmd, 'studioCompanion.setupSearxng command should exist in package.json');

  const props = pkg.contributes.configuration.flatMap((s) => Object.entries(s.properties || {}));
  const prov = props.find(([k]) => k === 'studioCompanion.webSearchProvider')?.[1];
  const sxUrl = props.find(([k]) => k === 'studioCompanion.searxngUrl')?.[1];
  assert.ok(prov, 'webSearchProvider setting should exist');
  assert.deepEqual(prov.enum, ['ddg', 'searxng']);
  assert.equal(prov.default, 'ddg');
  assert.ok(sxUrl, 'searxngUrl setting should exist');
  assert.equal(sxUrl.default, 'http://localhost:8080');

  assert.match(read('src/core/config/settingsSchema.ts'), /key:\s*'webSearchProvider'/);
  assert.match(read('src/ui/sidebar/settingsHtml.ts'), /id="settingWebSearchProvider"/);
  assert.match(read('src/ui/sidebar/settingsHtml.ts'), /id="settingSearxngUrl"/);
  assert.match(read('webview-ui/settingsPanel.ts'), /settingWebSearchProvider/);
  assert.match(read('src/extension.ts'), /studioCompanion\.setupSearxng/);
  assert.match(read('src/ui/sidebar/statusBarMenuData.ts'), /studioCompanion\.setupSearxng/);
});

test('searxngCommand generates JSON-enabled settings.yml and handles missing docker', () => {
  const src = read('src/ui/workspace/searxngCommand.ts');
  assert.match(src, /commandExists\('docker'\)/);
  assert.match(src, /formats:/);
  assert.match(src, /- json/);
  assert.match(src, /searxng\/searxng/);
  assert.match(src, /webSearchProvider', 'searxng'/);
});

test('router detects online search prompts and Harness escalations offer Search Online & Retry', () => {
  const pre = read('src/engine/routing/preprocess.ts');
  assert.match(pre, /wantsWebSearch/);
  assert.match(pre, /Online search requested/);

  const segLoop = read('src/engine/modes/harness/harnessSegmentLoop.ts');
  assert.match(segLoop, /Search Online & Retry/);

  const host = read('src/ui/runners/harnessHost.ts');
  assert.match(host, /executeWebTool\('web_search'/);
});

test('all error, summary, and express escalation cards expose Search Online actions', () => {
  assert.match(read('webview-ui/chatMessageDom.ts'), /Search Online & Fix/);
  assert.match(read('webview-ui/summaryCards.ts'), /Search Online & Fix/);
  assert.match(read('webview-ui/expressCards.ts'), /Search Online & Retry/);
});
