import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

function walkTs(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkTs(full));
    else if (entry.name.endsWith('.ts') && !entry.name.endsWith('.d.ts')) out.push(full);
  }
  return out;
}

function resolveMod(curFile, mod) {
  if (!mod.startsWith('.')) return null;
  const base = path.normalize(path.join(path.dirname(curFile), mod));
  if (fs.existsSync(base + '.ts') && fs.statSync(base + '.ts').isFile()) return base + '.ts';
  const idx = path.join(base, 'index.ts');
  if (fs.existsSync(idx) && fs.statSync(idx).isFile()) return idx;
  return null;
}

test('all relative TypeScript imports resolve to exported symbols across src/ and webview-ui/', () => {
  const files = [...walkTs('src'), ...walkTs('webview-ui')];
  const exportsMap = new Map();
  const reexportsStar = new Map();

  const exportDeclRe = /export\s+(?:declare\s+)?(?:async\s+)?(?:function|const|let|var|class|interface|type|enum)\s+([A-Za-z0-9_$]+)/g;
  const exportListRe = /export\s+(?:type\s+)?\{([^}]+)\}(?:\s*from\s*['"]([^'"]+)['"])?/g;
  const exportStarRe = /export\s+\*\s+from\s*['"]([^'"]+)['"]/g;
  const importRe = /import\s+(?:type\s+)?\{([^}]+)\}\s*from\s*['"]([^'"]+)['"]/gs;

  for (const f of files) {
    const txt = fs.readFileSync(f, 'utf8');
    const ex = new Set();
    for (const m of txt.matchAll(exportDeclRe)) ex.add(m[1]);
    for (const m of txt.matchAll(exportListRe)) {
      for (const item of m[1].split(',')) {
        const clean = item.trim();
        if (!clean) continue;
        const parts = clean.split(/\s+as\s+/);
        ex.add(parts[parts.length - 1].trim().replace(/^type\s+/, ''));
      }
    }
    exportsMap.set(f, ex);
    const stars = [];
    for (const m of txt.matchAll(exportStarRe)) {
      const target = resolveMod(f, m[1]);
      if (target) stars.push(target);
    }
    reexportsStar.set(f, stars);
  }

  function getAllExports(f, seen = new Set()) {
    if (seen.has(f)) return new Set();
    seen.add(f);
    const res = new Set(exportsMap.get(f) || []);
    for (const s of reexportsStar.get(f) || []) {
      for (const item of getAllExports(s, seen)) res.add(item);
    }
    return res;
  }

  const errors = [];
  for (const f of files) {
    const txt = fs.readFileSync(f, 'utf8');
    for (const m of txt.matchAll(importRe)) {
      const mod = m[2];
      if (!mod.startsWith('.')) continue;
      const target = resolveMod(f, mod);
      if (!target) {
        errors.push(`${f}: unresolved module '${mod}'`);
        continue;
      }
      const avail = getAllExports(target);
      for (const item of m[1].split(',')) {
        const clean = item.trim().replace(/^type\s+/, '').trim();
        if (!clean) continue;
        const name = clean.split(/\s+as\s+/)[0].trim();
        if (name && !avail.has(name)) {
          errors.push(`${f}: '${name}' not exported by ${target} (import '${mod}')`);
        }
      }
    }
  }

  assert.deepEqual(errors, [], `Import/export errors found:\n${errors.join('\n')}`);
});
