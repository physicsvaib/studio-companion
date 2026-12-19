import { LMStudioClient } from '../../infra/llm/client';
import { buildLocalLoadingPack, collectProjectSnapshot, LoadingCompanionPack, ProjectFact, ProjectInsight, ProjectQuizItem } from './loadingCompanion';
import { sampleRandomSourceFiles } from './loadingCompanionFiles';

const recentShown: string[] = [];
const recentFiles: string[] = [];

export function clearLoadingCompanionCache(): void { recentShown.length = 0; recentFiles.length = 0; }
export function buildFreshLocalLoadingPack(): LoadingCompanionPack {
  const pack = buildLocalLoadingPack(undefined, recentFiles);
  recordShown(pack);
  return pack;
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const isStudioTrivia = (s: string) => /studio companion|\.studio_companion|scratch_pad|user steering|project pulse/i.test(s);

function recordShown(pack: LoadingCompanionPack): void {
  for (const f of pack.facts) recentShown.push(norm(f.text));
  for (const q of pack.quiz) recentShown.push(norm(q.question));
  for (const ins of pack.insights) recentFiles.push(ins.filePath);
  if (recentShown.length > 48) recentShown.splice(0, recentShown.length - 48);
  if (recentFiles.length > 24) recentFiles.splice(0, recentFiles.length - 24);
}

function dedupeItems<T>(items: T[], getText: (item: T) => string): T[] {
  const seen = new Set(recentShown);
  return items.filter((item) => {
    const t = getText(item);
    const k = norm(t);
    if (!k || seen.has(k) || isStudioTrivia(t)) return false;
    seen.add(k);
    return true;
  });
}

function parseInsights(raw: unknown): ProjectInsight[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((i): i is Record<string, unknown> => Boolean(i && typeof i === 'object'))
    .map((i) => ({
      filePath: String(i.filePath || '').trim(),
      whyPicked: String(i.whyPicked || '').trim() || 'Randomly sampled from the workspace.',
      whatItDoes: String(i.whatItDoes || '').trim(),
      algorithm: String(i.algorithm || '').trim() || 'Modular procedural logic.',
      alternatives: String(i.alternatives || '').trim() || 'Alternative trade-offs depend on scale.',
    }))
    .filter((i) => i.filePath.length > 0 && i.whatItDoes.length > 8 && !isStudioTrivia(i.filePath));
}

function parseCompanionJson(raw: string): { facts: ProjectFact[]; quiz: ProjectQuizItem[]; insights: ProjectInsight[] } | null {
  const s = raw.indexOf('{'), e = raw.lastIndexOf('}');
  if (s < 0 || e <= s) return null;
  try {
    const p = JSON.parse(raw.slice(s, e + 1)) as { facts?: unknown[]; quiz?: unknown[]; insights?: unknown[] };
    const facts = Array.isArray(p.facts) ? p.facts.filter((f): f is { category?: unknown; text?: unknown } => Boolean(f && typeof f === 'object'))
      .map((f) => ({ category: String(f.category || 'CODE').slice(0, 16).toUpperCase(), text: String(f.text || '').trim() })).filter((f) => f.text.length > 8) : [];
    const quiz = Array.isArray(p.quiz) ? p.quiz.filter((q): q is { question?: unknown; options?: unknown[]; correctIndex?: unknown; explanation?: unknown } => Boolean(q && typeof q === 'object'))
      .map((q) => {
        const options = Array.isArray(q.options) ? q.options.map(String).filter(Boolean).slice(0, 4) : [];
        const idx = Number(q.correctIndex);
        return { question: String(q.question || '').trim(), options, correctIndex: Number.isInteger(idx) && idx >= 0 && idx < options.length ? idx : 0, explanation: String(q.explanation || '').trim() || 'Grounded in project source files.' };
      }).filter((q) => q.question.length > 8 && q.options.length >= 2) : [];
    const insights = parseInsights(p.insights);
    return (facts.length || quiz.length || insights.length) ? { facts, quiz, insights } : null;
  } catch { return null; }
}

export async function getOrGenerateLoadingPack(opts: {
  client?: LMStudioClient; modelId?: string; userPrompt?: string; mode?: string; methodology?: string; forceRefresh?: boolean;
}): Promise<LoadingCompanionPack> {
  const local = buildLocalLoadingPack(undefined, recentFiles);
  const finalize = (pack: LoadingCompanionPack): LoadingCompanionPack => { recordShown(pack); return pack; };
  if (!opts.client || !opts.modelId) return finalize(local);
  try {
    const snap = collectProjectSnapshot();
    const sampled = sampleRandomSourceFiles(snap.root, 3, recentFiles);
    const sampledBlock = sampled.map((f) => `--- ${f.filePath} (${f.lineCount} lines) ---\n${f.snippet}`).join('\n\n');
    const avoid = recentShown.slice(-16).map((t) => `- ${t}`).join('\n');
    const prompt = [
      `Project: ${snap.name} (${snap.stack}) | Folders: ${snap.topDirs.join(', ') || 'root'} | Run: ${snap.defaultRun || 'n/a'} | Test: ${snap.defaultTest || 'n/a'}`,
      opts.userPrompt ? `Current user task: "${opts.userPrompt.slice(0, 300)}"` : '',
      opts.forceRefresh && opts.mode ? `Priority refresh tab: ${opts.mode} — generate completely new, deeper items especially for this tab.` : '',
      sampledBlock ? `Sampled project files:\n${sampledBlock}` : '',
      avoid ? `NEVER repeat these recent items:\n${avoid}` : '',
      'CRITICAL: Focus 100% on THIS project codebase, algorithms, data structures, edge cases, and sampled files. NEVER mention or ask about Studio Companion, .studio_companion, scratch_pad, steering, modes, or the IDE extension itself.',
      'Return ONLY valid JSON: {"facts":[{"category":"CODE|ALGO|ARCH|EDGE|TEST","text":"1 specific sentence"}],"quiz":[{"question":"specific question about this project code or concepts","options":["A","B","C","D"],"correctIndex":0,"explanation":"1 short sentence"}],"insights":[{"filePath":"exact path from sampled files","whyPicked":"why this file matters","whatItDoes":"concise role","algorithm":"algorithm or pattern used","alternatives":"viable alternatives & trade-offs"}]} with 3 fresh facts, 2 fresh quiz items, and 1 insight per sampled file.',
    ].filter(Boolean).join('\n\n');
    const raw = await opts.client.completeOnce(opts.modelId, [{ role: 'user', content: prompt }], { maxTokens: 950, temperature: 0.85, reasoningEffort: 'none' });
    const parsed = parseCompanionJson(raw);
    if (!parsed) return finalize(local);
    const freshFacts = dedupeItems(parsed.facts, (f) => f.text);
    const freshQuiz = dedupeItems(parsed.quiz, (q) => q.question);
    const freshIns = opts.forceRefresh ? parsed.insights.filter((i) => !recentFiles.includes(i.filePath)) : parsed.insights;
    return finalize({ facts: freshFacts.length ? freshFacts : local.facts, quiz: freshQuiz.length ? freshQuiz : local.quiz, insights: freshIns.length ? freshIns : local.insights, source: 'llm', generatedAt: Date.now() });
  } catch { return finalize(local); }
}
