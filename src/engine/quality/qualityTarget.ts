import * as fs from 'node:fs';
import * as path from 'node:path';

export const DEFAULT_QUALITY_CHECKS: string[] = [
  'Cognitive load: identify confusing code, dense expressions, deep nesting, or unclear naming.',
  'Separation of concerns: flag mixed I/O, parsing, business logic, or error mapping in the same function or module.',
  'SOLID and design principles: flag concrete violations of single responsibility, dependency boundaries, or open/closed design.',
];

export type QualityCheckMode = 'combined' | 'individual';

export interface QualityTargetFile {
  absPath: string;
  relPath: string;
}

export type ResolveQualityTargetResult =
  | { ok: true; label: string; files: QualityTargetFile[] }
  | { ok: false; error: string };

const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', 'out', 'build', 'target', '.studio_companion', '.venv', 'venv', '__pycache__']);
const CODE_EXTS = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.py', '.rs', '.go', '.java', '.c', '.cpp', '.cs']);

function collectFiles(root: string, dir: string, out: QualityTargetFile[], limit = 100): void {
  if (out.length >= limit) return;
  let entries: fs.Dirent[];
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
  for (const e of entries) {
    if (out.length >= limit) break;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (!e.name.startsWith('.') && !SKIP_DIRS.has(e.name)) collectFiles(root, full, out, limit);
    } else if (e.isFile() && CODE_EXTS.has(path.extname(e.name).toLowerCase())) {
      out.push({ absPath: full, relPath: path.relative(root, full).replace(/\\/g, '/') });
    }
  }
}

export function resolveQualityTargets(
  rawArg: string,
  workspaceRoot: string,
  activeFilePath?: string
): ResolveQualityTargetResult {
  const trimmed = rawArg.trim().replace(/^["']|["']$/g, '');
  if (!trimmed) {
    if (!activeFilePath || !fs.existsSync(activeFilePath)) {
      return { ok: false, error: 'No active file open. Open a file or pass a file/folder path.' };
    }
    const rel = path.relative(workspaceRoot, activeFilePath).replace(/\\/g, '/');
    const relPath = rel && !rel.startsWith('..') ? rel : path.basename(activeFilePath);
    return { ok: true, label: relPath, files: [{ absPath: activeFilePath, relPath }] };
  }
  const resolved = path.isAbsolute(trimmed) ? path.resolve(trimmed) : path.resolve(workspaceRoot, trimmed);
  if (!fs.existsSync(resolved)) return { ok: false, error: `Path not found: ${trimmed}` };
  try {
    const stat = fs.statSync(resolved);
    const rel = path.relative(workspaceRoot, resolved).replace(/\\/g, '/');
    const label = rel && !rel.startsWith('..') ? rel : resolved;
    if (stat.isFile()) return { ok: true, label, files: [{ absPath: resolved, relPath: label }] };
    if (!stat.isDirectory()) return { ok: false, error: `Unsupported path type: ${trimmed}` };
    const files: QualityTargetFile[] = [];
    collectFiles(workspaceRoot, resolved, files);
    if (!files.length) return { ok: false, error: `No source files found in ${label}` };
    return { ok: true, label, files };
  } catch (err) {
    return { ok: false, error: `Cannot inspect path: ${err instanceof Error ? err.message : String(err)}` };
  }
}

export function mirroredReportPaths(workspaceRoot: string, relPath: string): { jsonPath: string; mdPath: string } {
  const safeRel = relPath.replace(/^[\\/]+/, '').replace(/\.\./g, '_');
  const base = path.join(workspaceRoot, '.studio_companion', 'scratch_pad', 'quality_reports', safeRel);
  return { jsonPath: `${base}.json`, mdPath: `${base}.md` };
}
