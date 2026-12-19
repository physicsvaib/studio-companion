import { getRuntimeHost } from '../../core/host/runtimeHost';
import { ensureProjectIndexReady, queryProjectIndex } from '../../infra/storage/projectIndex';
import * as fs from 'fs';
import * as path from 'path';
import { UserIntent } from '../routing/preprocess';
import { isSensitiveFilePath } from '../../core/permissions/secretGuard';

function detectManifestSummary(root: string): string[] {
  const lines: string[] = [];
  const readSafe = (rel: string, max = 1800) => {
    try {
      const p = path.join(root, rel);
      if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) return '';
      return fs.readFileSync(p, 'utf8').slice(0, max);
    } catch { return ''; }
  };
  const pkgRaw = readSafe('package.json', 2200);
  if (pkgRaw) {
    try {
      const pkg = JSON.parse(pkgRaw) as { name?: string; scripts?: Record<string, string>; dependencies?: Record<string, string>; devDependencies?: Record<string, string> };
      const deps = [...Object.keys(pkg.dependencies || {}), ...Object.keys(pkg.devDependencies || {})].slice(0, 20);
      const testScript = pkg.scripts?.test ? `test="${pkg.scripts.test}"` : '';
      lines.push(`- package.json (${pkg.name || 'node'}): ${[testScript, deps.length ? `deps=[${deps.join(', ')}]` : ''].filter(Boolean).join(' · ')}`);
    } catch { /* ignore */ }
  }
  const pyRaw = readSafe('pyproject.toml', 2200);
  if (pyRaw) {
    const depMatch = pyRaw.match(/dependencies\s*=\s*\[[\s\S]*?\]/i)?.[0] || pyRaw.slice(0, 900);
    const runner = /pytest-bdd/i.test(pyRaw) ? 'pytest (pytest-bdd)' : /behave/i.test(pyRaw) ? 'behave' : /pytest/i.test(pyRaw) ? 'pytest' : 'python';
    lines.push(`- pyproject.toml (runner: ${runner}):\n${depMatch.trim()}`);
  }
  const hasUv = fs.existsSync(path.join(root, 'uv.lock'));
  const hasVenv = fs.existsSync(path.join(root, '.venv')) || fs.existsSync(path.join(root, 'venv'));
  if (hasUv || hasVenv) {
    lines.push(`- Python Env: ${hasUv ? 'uv (uv.lock) + ' : ''}${hasVenv ? '.venv' : 'managed env'} active. run_terminal auto-activates .venv; use \`uv run pytest\` or \`pytest\` — NEVER run pip install --break-system-packages.`);
  }
  if (fs.existsSync(path.join(root, 'pytest.ini'))) lines.push('- pytest.ini present (runner: pytest)');
  if (fs.existsSync(path.join(root, 'conftest.py'))) lines.push('- root conftest.py present');
  if (fs.existsSync(path.join(root, 'Cargo.toml'))) lines.push('- Cargo.toml present (run: cargo run · test: cargo test)');
  if (fs.existsSync(path.join(root, 'go.mod'))) lines.push('- go.mod present (runner: go test ./...)');
  return lines;
}

export async function buildGroundingPack(rawText: string, intent: UserIntent): Promise<string> {
  if (intent === 'conversational') return '';
  const root = getRuntimeHost().getWorkspaceRoot();
  if (!root) return '';

  const manifestLines = detectManifestSummary(root);
  await ensureProjectIndexReady();
  const hits = queryProjectIndex(rawText, 22).filter((h) => !isSensitiveFilePath(h.entry.relPath));

  const matched = hits.filter((h) => h.score > 0);
  const treePreview = (matched.length > 0 ? matched : hits.slice(0, 15)).map((h) => {
    const exp = h.entry.exports.length ? ` [${h.entry.exports.slice(0, 3).join(', ')}]` : '';
    return `${h.entry.relPath} (${h.entry.lineCount}L)${exp}`;
  });

  const preloadCandidates = hits.filter((h) => h.score >= 4).slice(0, 3).map((h) => h.entry.relPath);
  const preloaded: string[] = [];
  let totalPreloadChars = 0;
  for (const rel of preloadCandidates) {
    if (totalPreloadChars >= 3200) break;
    try {
      const full = path.join(root, rel);
      const stat = fs.statSync(full);
      if (stat.isDirectory() || stat.size > 40 * 1024) continue;
      const numbered = fs.readFileSync(full, 'utf8').split('\n').slice(0, 90).map((l, i) => `${i + 1}: ${l}`).join('\n').slice(0, 1300);
      totalPreloadChars += numbered.length;
      preloaded.push(`--- ${rel} ---\n${numbered}`);
    } catch { /* ignore */ }
  }

  const sections: string[] = ['=== WORKSPACE GROUNDING (FROM /project_index) ==='];
  if (manifestLines.length > 0) sections.push(`Project & Test Runner:\n${manifestLines.join('\n')}`);
  if (treePreview.length > 0) sections.push(`Indexed Relevant Files:\n${treePreview.join('\n')}`);
  if (preloaded.length > 0) sections.push(`Pre-loaded Key Files (do NOT re-read unless truncated):\n${preloaded.join('\n\n')}`);
  return sections.length > 1 ? sections.join('\n\n') : '';
}
