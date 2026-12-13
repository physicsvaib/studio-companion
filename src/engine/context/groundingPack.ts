import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { UserIntent } from '../routing/preprocess';
import { isSensitiveFilePath } from '../../core/permissions/secretGuard';

const STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'are', 'was', 'were', 'have', 'has', 'had',
  'will', 'would', 'should', 'could', 'you', 'your', 'our', 'can', 'not', 'all', 'already', 'written',
  'continue', 'there', 'here', 'create', 'edit', 'update', 'make', 'build', 'write', 'add', 'fix',
  'test', 'tests', 'file', 'files', 'code', 'scenario', 'scenarios', 'active', 'exists', 'matches',
]);

function extractPromptTokens(text: string): string[] {
  const raw = text.toLowerCase().match(/[a-z0-9_./-]{3,}/g) || [];
  const out = new Set<string>();
  for (const tok of raw) {
    if (STOPWORDS.has(tok)) continue;
    out.add(tok);
    for (const part of tok.split(/[./_-]+/)) {
      if (part.length >= 3 && !STOPWORDS.has(part)) out.add(part);
    }
  }
  return Array.from(out).slice(0, 16);
}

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
  if (fs.existsSync(path.join(root, 'Cargo.toml'))) lines.push('- Cargo.toml present (runner: cargo test)');
  if (fs.existsSync(path.join(root, 'go.mod'))) lines.push('- go.mod present (runner: go test ./...)');
  return lines;
}

export async function buildGroundingPack(rawText: string, intent: UserIntent): Promise<string> {
  if (intent === 'conversational') return '';
  const root = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
  if (!root) return '';

  const tokens = extractPromptTokens(rawText);
  const manifestLines = detectManifestSummary(root);

  let relPaths: string[] = [];
  try {
    const uris = await vscode.workspace.findFiles('**/*', '**/{node_modules,.git,dist,__pycache__,.venv,.studio_companion}/**', 250);
    relPaths = uris.map((u) => vscode.workspace.asRelativePath(u, false)).filter((p) => !isSensitiveFilePath(p)).sort();
  } catch { relPaths = []; }

  const scored = relPaths.map((p) => {
    const low = p.toLowerCase();
    let score = 0;
    for (const t of tokens) if (low.includes(t)) score += t.includes('.') || t.includes('/') ? 4 : 2;
    if (/(conftest|pytest|behave|base\.py|models\.py|schema)/i.test(low)) score += 1;
    return { p, score };
  });
  scored.sort((a, b) => b.score - a.score || a.p.localeCompare(b.p));

  const relevantPaths = scored.filter((s) => s.score > 0).slice(0, 25).map((s) => s.p);
  const treePreview = relevantPaths.length > 0 ? relevantPaths : relPaths.slice(0, 25);

  const preloadCandidates = scored.filter((s) => s.score >= 2).slice(0, 3).map((s) => s.p);
  const preloaded: string[] = [];
  let totalPreloadChars = 0;
  for (const rel of preloadCandidates) {
    if (totalPreloadChars >= 3600) break;
    try {
      const full = path.join(root, rel);
      const stat = fs.statSync(full);
      if (stat.isDirectory() || stat.size > 40 * 1024) continue;
      const numbered = fs.readFileSync(full, 'utf8').split('\n').slice(0, 90).map((l, i) => `${i + 1}: ${l}`).join('\n').slice(0, 1400);
      totalPreloadChars += numbered.length;
      preloaded.push(`--- ${rel} ---\n${numbered}`);
    } catch { /* ignore */ }
  }

  const sections: string[] = ['=== WORKSPACE GROUNDING (AUTO-LOADED) ==='];
  if (manifestLines.length > 0) sections.push(`Project & Test Runner:\n${manifestLines.join('\n')}`);
  if (treePreview.length > 0) sections.push(`Relevant Files:\n${treePreview.join('\n')}`);
  if (preloaded.length > 0) sections.push(`Pre-loaded Key Files (do NOT re-read unless truncated):\n${preloaded.join('\n\n')}`);
  return sections.length > 1 ? sections.join('\n\n') : '';
}
