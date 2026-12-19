import * as fs from 'node:fs';
import * as path from 'node:path';

export interface SampledSourceFile {
  filePath: string;
  snippet: string;
  symbols: string[];
  lineCount: number;
}

export interface ProjectInsight {
  filePath: string;
  whyPicked: string;
  whatItDoes: string;
  algorithm: string;
  alternatives: string;
}

const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', 'out', 'build', 'target', '.studio_companion', '.venv', 'venv', '__pycache__']);
const CODE_EXTS = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.py', '.rs', '.go', '.java', '.c', '.cpp', '.cs']);

function collectCodeFiles(root: string, dir: string, out: string[], limit = 200): void {
  if (out.length >= limit) return;
  let entries: fs.Dirent[];
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
  for (const e of entries) {
    if (out.length >= limit) break;
    if (e.isDirectory()) {
      if (!e.name.startsWith('.') && !SKIP_DIRS.has(e.name)) collectCodeFiles(root, path.join(dir, e.name), out, limit);
    } else if (e.isFile() && CODE_EXTS.has(path.extname(e.name).toLowerCase())) {
      out.push(path.relative(root, path.join(dir, e.name)).replace(/\\/g, '/'));
    }
  }
}

export function extractFileSymbols(raw: string): string[] {
  const found: string[] = [];
  const patterns = [
    /(?:pub\s+)?(?:async\s+)?fn\s+([A-Za-z_][A-Za-z0-9_]*)/g,
    /(?:pub\s+)?(?:struct|enum|trait|type)\s+([A-Za-z_][A-Za-z0-9_]*)/g,
    /export\s+(?:async\s+)?(?:function|const|class|interface|type)\s+([A-Za-z_$][A-Za-z0-9_$]*)/g,
    /^(?:async\s+)?def\s+([A-Za-z_][A-Za-z0-9_]*)/gm,
    /^class\s+([A-Za-z_][A-Za-z0-9_]*)/gm,
    /^func\s+(?:\([^)]*\)\s+)?([A-Za-z_][A-Za-z0-9_]*)/gm,
  ];
  for (const re of patterns) {
    for (const m of raw.matchAll(re)) {
      if (m[1] && !found.includes(m[1])) found.push(m[1]);
      if (found.length >= 8) return found;
    }
  }
  return found;
}

export function sampleRandomSourceFiles(root: string, count = 3, avoidPaths: string[] = []): SampledSourceFile[] {
  const all: string[] = [];
  collectCodeFiles(root, root, all);
  if (!all.length) return [];
  const avoid = new Set(avoidPaths);
  const fresh = all.filter((p) => !avoid.has(p));
  const pool = [...(fresh.length ? fresh : all)];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, Math.min(count, pool.length)).map((rel) => {
    try {
      const raw = fs.readFileSync(path.join(root, rel), 'utf8');
      return { filePath: rel, snippet: raw.slice(0, 1400), symbols: extractFileSymbols(raw), lineCount: raw.split(/\r?\n/).length };
    } catch {
      return { filePath: rel, snippet: '', symbols: [], lineCount: 0 };
    }
  });
}

export function inferPattern(snippet: string): { label: string; algo: string; alt: string } {
  if (/\.swap\(|pivot|partition|merge\s*\(|bucket|radix|counting/i.test(snippet)) return { label: 'Sorting / Partitioning', algo: 'Comparison or distribution sorting operating on slices/arrays.', alt: 'Standard library sort (timsort/pdqsort) for production reliability and fewer edge-case bugs.' };
  if (/HashMap|HashSet|BTreeMap|Map<|new Set\(|Record</.test(snippet)) return { label: 'Associative Lookup', algo: 'Hash map or set lookup for fast membership and key-value state tracking.', alt: 'Sorted vector binary search or linear scan for very small collections.' };
  if (/Result<|Option<|match\s+\w+|unwrap_or|\?;/s.test(snippet)) return { label: 'Explicit Error/Option Handling', algo: 'Algebraic Result/Option types with exhaustive pattern matching.', alt: 'Exception throwing or sentinel return values (less compiler-checked).' };
  if (/for\s+.*in\s+|while\s+|\.iter\(|\.map\(|\.filter\(/.test(snippet)) return { label: 'Iterative Traversal', algo: 'Single-pass or nested loop / iterator pipeline over collection elements.', alt: 'Recursive divide-and-conquer or vectorized batch processing where applicable.' };
  if (/spawn\(|execFile|child_process/.test(snippet)) return { label: 'Subprocess Execution', algo: 'Subprocess spawning with async stream capture and timeouts.', alt: 'In-process worker threads or native bindings for lower IPC overhead.' };
  if (/new RegExp|match\(|replace\(/.test(snippet)) return { label: 'Pattern Matching', algo: 'Regex-driven pattern matching and text normalization.', alt: 'Structured parser or state machine for stricter grammar rules.' };
  if (/async\s+function|Promise\.all|await\s+/.test(snippet)) return { label: 'Async Control Flow', algo: 'Async/await control flow with non-blocking I/O.', alt: 'Synchronous blocking calls for simple scripts with low concurrency.' };
  return { label: 'Modular Logic', algo: 'Small, focused functions with explicit inputs and outputs.', alt: 'A single cohesive module if call overhead or cross-file jumping becomes noisy.' };
}

export function buildLocalInsights(root: string, avoidPaths: string[] = []): ProjectInsight[] {
  return sampleRandomSourceFiles(root, 3, avoidPaths).map((s) => {
    const { algo, alt } = inferPattern(s.snippet);
    const dir = path.dirname(s.filePath);
    const syms = s.symbols.length ? `Defines ${s.symbols.slice(0, 5).join(', ')}` : `Contains ${s.lineCount} lines of implementation`;
    return {
      filePath: s.filePath,
      whyPicked: `Fresh random sample from ${dir === '.' ? 'workspace root' : dir} (${s.lineCount} lines).`,
      whatItDoes: `${syms}.`,
      algorithm: algo,
      alternatives: alt,
    };
  });
}
