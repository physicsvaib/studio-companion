import { renderCollapseButtonHtml } from './collapsibleCard';
import { escapeHtml } from './markdown';

export type LoadingGameMode = 'facts' | 'interactive' | 'insights';

export interface LoadingGameInsight {
  filePath: string;
  whyPicked: string;
  whatItDoes: string;
  algorithm: string;
  alternatives: string;
}

export interface LoadingGamePack {
  facts: Array<{ category: string; text: string }>;
  quiz: Array<{ question: string; options: string[]; correctIndex: number; explanation: string }>;
  insights?: LoadingGameInsight[];
  source?: string;
}

export function renderFactsBody(pack: LoadingGamePack, factIdx: number): string {
  if (!pack.facts.length) return '<div class="lg-empty">Gathering project facts...</div>';
  const item = pack.facts[factIdx % pack.facts.length];
  return `<div class="lg-fact-row"><span class="lg-cat">${escapeHtml(item.category)}</span><span class="lg-counter">${(factIdx % pack.facts.length) + 1}/${pack.facts.length}</span></div>
    <div class="lg-fact-text">${escapeHtml(item.text)}</div>
    <div class="lg-nav"><button type="button" class="btn ghost mini" data-lg="prevFact">‹ Prev</button><button type="button" class="btn ghost mini" data-lg="nextFact">Next ›</button></div>`;
}

export function renderQuizBody(pack: LoadingGamePack, quizIdx: number, selectedOpt: number | null): string {
  if (!pack.quiz.length) return '<div class="lg-empty">Preparing project awareness quiz...</div>';
  const q = pack.quiz[quizIdx % pack.quiz.length];
  const opts = q.options.map((opt, idx) => {
    let cls = 'lg-opt';
    if (selectedOpt !== null) cls += idx === q.correctIndex ? ' correct' : idx === selectedOpt ? ' wrong' : '';
    return `<button type="button" class="${cls}" data-opt="${idx}" ${selectedOpt !== null ? 'disabled' : ''}>${escapeHtml(opt)}</button>`;
  }).join('');
  const fb = selectedOpt !== null
    ? `<div class="lg-feedback">${selectedOpt === q.correctIndex ? '✓ ' : '✕ '}${escapeHtml(q.explanation)}</div>
       <div class="lg-nav"><button type="button" class="btn primary mini" data-lg="nextQuiz">Next Question →</button></div>`
    : '';
  return `<div class="lg-q-text">${escapeHtml(q.question)}</div><div class="lg-opts">${opts}</div>${fb}`;
}

export function renderInsightsBody(pack: LoadingGamePack, insightIdx: number): string {
  const list = pack.insights || [];
  if (!list.length) return '<div class="lg-empty">Sampling workspace files for insights...</div>';
  const item = list[insightIdx % list.length];
  return `<div class="lg-fact-row"><span class="lg-insight-file">${escapeHtml(item.filePath)}</span><span class="lg-counter">${(insightIdx % list.length) + 1}/${list.length}</span></div>
    <div class="lg-insight-block"><span class="lg-insight-label">Doing:</span> ${escapeHtml(item.whatItDoes)}</div>
    <div class="lg-insight-block"><span class="lg-insight-label">Algorithm:</span> ${escapeHtml(item.algorithm)}</div>
    <div class="lg-insight-block"><span class="lg-insight-label">Alternatives:</span> ${escapeHtml(item.alternatives)}</div>
    <div class="lg-insight-block"><span class="lg-insight-label">Why picked:</span> ${escapeHtml(item.whyPicked)}</div>
    <div class="lg-nav"><button type="button" class="btn ghost mini" data-lg="prevInsight">‹ Prev</button><button type="button" class="btn ghost mini" data-lg="nextInsight">Next ›</button></div>`;
}

export function renderLoadingGameShell(opts: {
  mode: LoadingGameMode;
  collapsed: boolean;
  score: number;
  answered: number;
  bodyHtml: string;
  refreshing?: boolean;
}): string {
  const scoreBadge = opts.mode === 'interactive' && opts.answered > 0 ? `<span class="lg-score">${opts.score}/${opts.answered}</span>` : '';
  const body = opts.collapsed ? '' : `<div class="lg-body">${opts.bodyHtml}</div>`;
  return `<div class="lg-head">
    <div class="lg-title-wrap"><span class="lg-title">Project Pulse</span>${scoreBadge}</div>
    <div class="lg-controls">
      <button type="button" class="lg-tab ${opts.mode === 'facts' ? 'active' : ''}" data-lg="modeFacts">Facts</button>
      <button type="button" class="lg-tab ${opts.mode === 'interactive' ? 'active' : ''}" data-lg="modeQuiz">Quiz</button>
      <button type="button" class="lg-tab ${opts.mode === 'insights' ? 'active' : ''}" data-lg="modeInsights">Insights</button>
      <button type="button" class="btn ghost mini" data-lg="refresh" ${opts.refreshing ? 'disabled' : ''} title="New project facts, quiz &amp; insights">${opts.refreshing ? '…' : '↻'}</button>
      ${renderCollapseButtonHtml(opts.collapsed, 'data-lg="toggleCollapse"')}
    </div>
  </div>${body}`;
}
