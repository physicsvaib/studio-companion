import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

function walkTs(dir) {
  const out = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) out.push(...walkTs(full));
    else if (ent.name.endsWith('.ts')) out.push(full);
  }
  return out;
}

test('UI and extension message contracts, DOM IDs, and package.json commands have zero drift', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  const extSrc = fs.readFileSync(path.join(root, 'src/extension.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(root, 'src/ui/workspace/shortcutActions.ts'), 'utf8');
  for (const c of pkg.contributes?.commands || []) {
    assert.ok(extSrc.includes(c.command), `Unregistered command: ${c.command}`);
  }

  const html = fs.readFileSync(path.join(root, 'src/ui/sidebar/webviewHtml.ts'), 'utf8') +
    fs.readFileSync(path.join(root, 'src/ui/sidebar/settingsHtml.ts'), 'utf8');
  const htmlIds = new Set([...html.matchAll(/id="([^"]+)"/g)].map((m) => m[1]));
  const wvTxt = walkTs(path.join(root, 'webview-ui')).map((f) => fs.readFileSync(f, 'utf8')).join('\n');
  for (const m of wvTxt.matchAll(/\$<[^>]*>\(\s*['"]([^'"]+)['"]\s*\)/g)) {
    assert.ok(htmlIds.has(m[1]), `Missing HTML ID: ${m[1]}`);
  }

  const routerTxt = fs.readFileSync(path.join(root, 'src/ui/sidebar/messageRouter.ts'), 'utf8');
  const routerCases = new Set([...routerTxt.matchAll(/case\s+'([^']+)'\s*:/g)].map((m) => m[1]));
  for (const m of wvTxt.matchAll(/postMessage\(\s*\{\s*type:\s*'([^']+)'/g)) {
    assert.ok(routerCases.has(m[1]), `Unhandled webview->extension message: ${m[1]}`);
  }

  const srcTxt = walkTs(path.join(root, 'src')).map((f) => fs.readFileSync(f, 'utf8')).join('\n');
  const handlerCases = new Set([...wvTxt.matchAll(/case\s+'([^']+)'\s*:/g)].map((m) => m[1]));
  for (const m of srcTxt.matchAll(/post\(\s*\{\s*type:\s*'([^']+)'/g)) {
    assert.ok(handlerCases.has(m[1]), `Unhandled extension->webview message: ${m[1]}`);
  }
});
