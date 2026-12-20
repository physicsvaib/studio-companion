import * as fs from 'node:fs';
import * as path from 'node:path';
import { LMStudioClient } from '../../infra/llm/client';
import { LoadingCompanionPack, ProjectFact, ProjectQuizItem } from './loadingCompanion';
import { buildLocalInsights, inferPattern, sampleRandomSourceFiles, SampledSourceFile } from './loadingCompanionFiles';
import { parseCompanionJson } from './loadingCompanionLlm';

export type PulseKind = 'insights' | 'quiz' | 'facts';
export type ResolveTargetResult = { ok: true; dir: string; label: string } | { ok: false; error: string };

export function resolvePulseTargetDir(rawArg: string, workspaceRoot: string): ResolveTargetResult {
  const trimmed = rawArg.trim().replace(/^["']|["']$/g, '');
  if (!trimmed || trimmed === '.') return { ok: true, dir: workspaceRoot, label: path.basename(workspaceRoot) || '.' };
  const resolved = path.isAbsolute(trimmed) ? path.resolve(trimmed) : path.resolve(workspaceRoot, trimmed);
  if (!fs.existsSync(resolved)) return { ok: false, error: `Directory not found: ${trimmed}` };
  try {
    if (!fs.statSync(resolved).isDirectory()) return { ok: false, error: `Path is not a directory: ${trimmed}` };
  } catch (err) {
    return { ok: false, error: `Cannot read directory: ${err instanceof Error ? err.message : String(err)}` };
  }
  const rel = path.relative(workspaceRoot, resolved).replace(/\\/g, '/');
  return { ok: true, dir: resolved, label: rel && !rel.startsWith('..') ? rel : resolved };
}

function buildLocalTargetPack(targetDir: string, sampled: SampledSourceFile[]): LoadingCompanionPack {
  const facts: ProjectFact[] = sampled.map((s) => {
    const { label } = inferPattern(s.snippet);
    const syms = s.symbols.length ? ` — defines ${s.symbols.slice(0, 3).join(', ')}` : '';
    return { category: path.extname(s.filePath).replace('.', '').toUpperCase() || 'FILE', text: `${s.filePath} (${s.lineCount} lines) uses ${label}${syms}.` };
  });
  const allPaths = sampled.map((s) => s.filePath);
  const quiz: ProjectQuizItem[] = sampled.map((s) => {
    const { label, algo } = inferPattern(s.snippet);
    const alts = ['Sorting / Partitioning', 'Associative Lookup', 'Explicit Error/Option Handling', 'Iterative Traversal', 'Pattern Matching', 'Async Control Flow', 'Modular Logic'].filter((l) => l !== label).slice(0, 3);
    if (s.symbols.length) {
      const distractors = allPaths.filter((p) => p !== s.filePath).slice(0, 3);
      while (distractors.length < 3) distractors.push(['config.ts', 'utils.ts', 'index.ts'][distractors.length]);
      return { question: `Which file in this directory defines \`${s.symbols[0]}\`?`, options: [s.filePath, ...distractors].slice(0, 4), correctIndex: 0, explanation: `${s.filePath} declares \`${s.symbols[0]}\` (${s.lineCount} lines).` };
    }
    return { question: `Which primary pattern appears in \`${s.filePath}\`?`, options: [label, ...alts], correctIndex: 0, explanation: `${s.filePath}: ${algo}` };
  });
  return { facts, quiz, insights: buildLocalInsights(targetDir), source: 'local', generatedAt: Date.now() };
}

export async function generatePulsePackForDir(opts: {
  client?: LMStudioClient; modelId?: string; targetDir: string; label: string; kind: PulseKind;
}): Promise<LoadingCompanionPack> {
  const sampled = sampleRandomSourceFiles(opts.targetDir, 5);
  const local = buildLocalTargetPack(opts.targetDir, sampled);
  if (!sampled.length || !opts.client || !opts.modelId) return local;
  try {
    const sampledBlock = sampled.map((f) => `--- ${f.filePath} (${f.lineCount} lines) ---\n${f.snippet}`).join('\n\n');
    const prompt = [
      `Target directory: ${opts.label}`,
      `Focus mode: ${opts.kind.toUpperCase()}`,
      `Sampled files:\n${sampledBlock}`,
      'Focus 100% on the sampled files in this target directory: code behavior, architecture, algorithms, data structures, and edge cases.',
      'Return ONLY valid JSON: {"facts":[{"category":"CODE|ALGO|ARCH|EDGE|TEST","text":"1 specific sentence"}],"quiz":[{"question":"specific question about this directory","options":["A","B","C","D"],"correctIndex":0,"explanation":"1 short sentence"}],"insights":[{"filePath":"exact path from sampled files","whyPicked":"why this file matters","whatItDoes":"concise role","algorithm":"algorithm or pattern used","alternatives":"viable alternatives & trade-offs"}]} with 4 facts, 3 quiz items, and 1 insight per sampled file.',
    ].join('\n\n');
    const parsed = parseCompanionJson(await opts.client.completeOnce(opts.modelId, [{ role: 'user', content: prompt }], undefined, 0.7));
    if (!parsed) return local;
    return {
      facts: parsed.facts.length ? parsed.facts : local.facts,
      quiz: parsed.quiz.length ? parsed.quiz : local.quiz,
      insights: parsed.insights.length ? parsed.insights : local.insights,
      source: 'llm',
      generatedAt: Date.now(),
    };
  } catch (err) {
    void err;
    return local;
  }
}

export function formatPulseMarkdown(kind: PulseKind, label: string, pack: LoadingCompanionPack): string {
  const tag = pack.source === 'llm' ? 'LLM' : 'local scan';
  if (kind === 'facts') {
    const lines = pack.facts.map((f) => `- **[${f.category}]** ${f.text}`);
    return [`### Facts — \`${label}\` (${tag})`, ...(lines.length ? lines : ['No source files found in this directory.'])].join('\n');
  }
  if (kind === 'quiz') {
    const blocks = pack.quiz.map((q, i) => `${i + 1}. **${q.question}**\n${q.options.map((o, idx) => `  ${idx === q.correctIndex ? '✓' : '-'} ${o}`).join('\n')}\n  _Why:_ ${q.explanation}`);
    return [`### Quiz — \`${label}\` (${tag})`, ...(blocks.length ? blocks : ['No source files found in this directory.'])].join('\n\n');
  }
  const blocks = pack.insights.map((ins) => `- **\`${ins.filePath}\`** — ${ins.whatItDoes}\n  - **Why picked:** ${ins.whyPicked}\n  - **Pattern/Algorithm:** ${ins.algorithm}\n  - **Alternatives:** ${ins.alternatives}`);
  return [`### File Insights — \`${label}\` (${tag})`, ...(blocks.length ? blocks : ['No source files found in this directory.'])].join('\n\n');
}
