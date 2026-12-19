import * as fs from 'node:fs';
import * as path from 'node:path';
import { getActiveWorkspaceRootPath } from '../../infra/storage/workspaceRoot';
import { buildLocalInsights, inferPattern, ProjectInsight, sampleRandomSourceFiles, SampledSourceFile } from './loadingCompanionFiles';

export type { ProjectInsight };
export interface ProjectFact { category: string; text: string; }
export interface ProjectQuizItem { question: string; options: string[]; correctIndex: number; explanation: string; }
export interface LoadingCompanionPack { facts: ProjectFact[]; quiz: ProjectQuizItem[]; insights: ProjectInsight[]; source: 'local' | 'llm'; generatedAt: number; }

function readSafe(filePath: string, maxChars = 4000): string {
  try { return fs.existsSync(filePath) ? fs.readFileSync(filePath, 'utf8').slice(0, maxChars) : ''; }
  catch { return ''; }
}

function listShallowFiles(root: string): { files: string[]; topDirs: string[] } {
  try {
    const entries = fs.readdirSync(root, { withFileTypes: true });
    const files = entries.filter((e) => e.isFile()).map((e) => e.name);
    const topDirs = entries.filter((e) => e.isDirectory() && !e.name.startsWith('.') && e.name !== 'node_modules' && e.name !== 'target').map((e) => e.name).slice(0, 8);
    return { files, topDirs };
  } catch { return { files: [], topDirs: [] }; }
}

function detectStack(files: string[], pkg: Record<string, unknown> | null): string {
  if (files.includes('Cargo.toml')) return 'Rust (Cargo)';
  if (files.includes('pyproject.toml') || files.includes('requirements.txt')) return 'Python';
  if (files.includes('go.mod')) return 'Go';
  if (pkg) {
    const deps = Object.keys({ ...(pkg.dependencies as object || {}), ...(pkg.devDependencies as object || {}) });
    return (deps.includes('typescript') || files.some((f) => f.endsWith('.ts'))) ? 'TypeScript / Node.js' : 'JavaScript / Node.js';
  }
  return 'General Workspace';
}

function detectManifestName(root: string, files: string[], pkg: Record<string, unknown> | null): string {
  if (pkg?.name) return String(pkg.name);
  if (files.includes('Cargo.toml')) {
    const m = readSafe(path.join(root, 'Cargo.toml'), 1200).match(/^\s*name\s*=\s*"([^"]+)"/m);
    if (m?.[1]) return m[1];
  }
  return path.basename(root) || 'Workspace';
}

export function collectProjectSnapshot(rootOverride?: string) {
  const root = rootOverride || getActiveWorkspaceRootPath() || process.cwd();
  const pkgRaw = readSafe(path.join(root, 'package.json'), 6000);
  let pkg: Record<string, unknown> | null = null;
  if (pkgRaw) { try { pkg = JSON.parse(pkgRaw) as Record<string, unknown>; } catch { pkg = null; } }
  const { files, topDirs } = rootOverride ? { files: [], topDirs: [] } : listShallowFiles(root);
  const stack = detectStack(files, pkg);
  const padText = readSafe(path.join(root, '.studio_companion/scratch_pad/project_pad/_index.md'), 2500);
  const guidanceText = readSafe(path.join(root, '.studio_companion/scratch_pad/guidance.md'), 1500);
  const scripts = (pkg?.scripts && typeof pkg.scripts === 'object') ? (pkg.scripts as Record<string, string>) : {};
  const defaultRun = stack === 'Rust (Cargo)' ? 'cargo run' : scripts.start || scripts.dev || '';
  const defaultTest = stack === 'Rust (Cargo)' ? 'cargo test' : scripts.test || '';
  return { root, name: detectManifestName(root, files, pkg), stack, scripts, defaultRun, defaultTest, topDirs, fileCount: files.length, padText, guidanceText };
}

function buildFileDrivenQuiz(sampled: SampledSourceFile[], allLabels: string[]): ProjectQuizItem[] {
  const items: ProjectQuizItem[] = [];
  for (const s of sampled) {
    if (s.symbols.length) {
      const sym = s.symbols[0];
      const distractors = allLabels.filter((p) => p !== s.filePath).slice(0, 3);
      while (distractors.length < 3) distractors.push(['src/config.rs', 'lib/utils.ts', 'app/router.py', 'pkg/server.go'][distractors.length]);
      const options = [s.filePath, ...distractors].filter((v, i, a) => a.indexOf(v) === i).slice(0, 4);
      items.push({ question: `Which file in this project defines \`${sym}\`?`, options, correctIndex: 0, explanation: `${s.filePath} declares \`${sym}\` (${s.lineCount} lines).` });
    }
    const { label, algo } = inferPattern(s.snippet);
    const altLabels = ['Sorting / Partitioning', 'Associative Lookup', 'Explicit Error/Option Handling', 'Iterative Traversal', 'Pattern Matching', 'Async Control Flow', 'Modular Logic'].filter((l) => l !== label).slice(0, 3);
    items.push({ question: `Which primary pattern appears in \`${s.filePath}\`?`, options: [label, ...altLabels], correctIndex: 0, explanation: `${s.filePath}: ${algo}` });
  }
  return items;
}

export function buildLocalLoadingPack(rootOverride?: string, avoidFiles: string[] = []): LoadingCompanionPack {
  const snap = collectProjectSnapshot(rootOverride);
  const sampled = rootOverride ? [] : sampleRandomSourceFiles(snap.root, 4, avoidFiles);
  const facts: ProjectFact[] = [];
  for (const s of sampled) {
    const { label } = inferPattern(s.snippet);
    facts.push({ category: path.extname(s.filePath).replace('.', '').toUpperCase() || 'FILE', text: `${s.filePath} (${s.lineCount} lines) uses ${label}${s.symbols.length ? ` — defines ${s.symbols.slice(0, 3).join(', ')}` : ''}.` });
  }
  if (!facts.length) {
    facts.push({ category: 'PROJECT', text: `${snap.name} uses ${snap.stack}${snap.topDirs.length ? ` across: ${snap.topDirs.join(', ')}` : ''}.` });
    if (snap.defaultRun || snap.defaultTest) facts.push({ category: 'EXECUTION', text: `Run: ${snap.defaultRun || 'n/a'} · Test: ${snap.defaultTest || 'n/a'}.` });
  }
  const allPaths = sampled.map((s) => s.filePath);
  const quiz = buildFileDrivenQuiz(sampled, allPaths);
  if (snap.defaultTest && quiz.length < 3) {
    quiz.push({ question: `Which command runs tests in ${snap.name}?`, options: [snap.defaultTest, 'gradle check', 'bundle exec rspec', 'dotnet test'].filter((v, i, a) => a.indexOf(v) === i).slice(0, 4), correctIndex: 0, explanation: `${snap.name} uses ${snap.stack} (${snap.defaultTest}).` });
  }
  const insights = rootOverride ? [] : buildLocalInsights(snap.root, avoidFiles);
  return { facts, quiz, insights, source: 'local', generatedAt: Date.now() };
}
