import { applyCollapsedState, createCollapseState } from './collapsibleCard';
import { LoadingGameMode, LoadingGamePack, renderFactsBody, renderInsightsBody, renderLoadingGameShell, renderQuizBody } from './loadingGameRender';
import type { VsCodeApi } from './types';

export type { LoadingGameMode, LoadingGamePack };

export function createLoadingGameController(host: HTMLElement, vscode: VsCodeApi) {
  let enabled = true;
  let mode: LoadingGameMode = 'facts';
  let active = false;
  const collapse = createCollapseState(false);
  let pack: LoadingGamePack = { facts: [], quiz: [], insights: [] };
  let factIdx = 0;
  let quizIdx = 0;
  let insightIdx = 0;
  let selectedOpt: number | null = null;
  let score = 0;
  let answered = 0;
  let rotateTimer: number | null = null;
  let refreshing = false;
  let refreshReqId = 0;
  let pendingReqId: number | null = null;
  let refreshMode: LoadingGameMode | null = null;

  const stopRotate = () => { if (rotateTimer !== null) { window.clearInterval(rotateTimer); rotateTimer = null; } };
  const startRotate = () => {
    stopRotate();
    if (!active || !enabled || collapse.isCollapsed() || mode !== 'facts' || pack.facts.length < 2) return;
    rotateTimer = window.setInterval(() => { factIdx = (factIdx + 1) % pack.facts.length; render(); }, 7000);
  };
  const setMode = (next: LoadingGameMode) => {
    if (mode === next) return;
    mode = next;
    vscode.postMessage({ type: 'updateSetting', key: 'loadingGameMode', value: next });
    if (next === 'facts') startRotate(); else stopRotate();
    render();
  };

  const bindEvents = () => {
    host.querySelectorAll<HTMLButtonElement>('[data-lg]').forEach((b) => {
      b.onclick = () => {
        const act = b.dataset.lg;
        const insLen = pack.insights?.length || 0;
        if (act === 'modeFacts') setMode('facts');
        else if (act === 'modeQuiz') setMode('interactive');
        else if (act === 'modeInsights') setMode('insights');
        else if (act === 'prevFact' && pack.facts.length) { factIdx = (factIdx - 1 + pack.facts.length) % pack.facts.length; render(); }
        else if (act === 'nextFact' && pack.facts.length) { factIdx = (factIdx + 1) % pack.facts.length; render(); }
        else if (act === 'prevInsight' && insLen) { insightIdx = (insightIdx - 1 + insLen) % insLen; render(); }
        else if (act === 'nextInsight' && insLen) { insightIdx = (insightIdx + 1) % insLen; render(); }
        else if (act === 'nextQuiz' && pack.quiz.length) { quizIdx = (quizIdx + 1) % pack.quiz.length; selectedOpt = null; render(); }
        else if (act === 'refresh' && !refreshing) { refreshing = true; refreshMode = mode; pendingReqId = ++refreshReqId; selectedOpt = null; pack = { facts: [], quiz: [], insights: [] }; stopRotate(); render(); vscode.postMessage({ type: 'refreshLoadingGame', mode, requestId: pendingReqId }); }
        else if (act === 'toggleCollapse') { if (collapse.toggle()) stopRotate(); else startRotate(); render(); }
      };
    });
    host.querySelectorAll<HTMLButtonElement>('[data-opt]').forEach((b) => {
      b.onclick = () => {
        if (selectedOpt !== null || !pack.quiz.length) return;
        selectedOpt = Number(b.dataset.opt);
        answered++;
        if (selectedOpt === pack.quiz[quizIdx % pack.quiz.length].correctIndex) score++;
        render();
      };
    });
  };

  const render = () => {
    const collapsed = collapse.isCollapsed();
    applyCollapsedState(host, collapsed);
    if (!enabled || !active || (!refreshing && !pack.facts.length && !pack.quiz.length && !(pack.insights?.length))) { host.classList.add('hidden'); stopRotate(); return; }
    host.classList.remove('hidden');
    const target = refreshMode ?? mode;
    const bodyHtml = refreshing ? `<div class="lg-empty">Re-ingesting workspace for fresh ${target === 'interactive' ? 'quiz questions' : target}...</div>` : mode === 'facts' ? renderFactsBody(pack, factIdx) : mode === 'interactive' ? renderQuizBody(pack, quizIdx, selectedOpt) : renderInsightsBody(pack, insightIdx);
    host.innerHTML = renderLoadingGameShell({ mode, collapsed, score, answered, bodyHtml, refreshing });
    bindEvents();
  };

  return {
    applySettings: (s: Record<string, unknown> | undefined) => {
      if (!s) return;
      if (typeof s.enableLoadingGame === 'boolean') enabled = s.enableLoadingGame;
      if (s.loadingGameMode === 'facts' || s.loadingGameMode === 'interactive' || s.loadingGameMode === 'insights') mode = s.loadingGameMode;
      render(); startRotate();
    },
    setPack: (next: LoadingGamePack | undefined, requestId?: number) => {
      if (!next || (pendingReqId !== null && requestId !== pendingReqId)) return;
      pack = next; refreshing = false; pendingReqId = null; refreshMode = null; factIdx = 0; quizIdx = 0; insightIdx = 0; selectedOpt = null; render(); startRotate();
    },
    setGenerating: (isGen: boolean) => { active = isGen; if (!isGen) stopRotate(); else startRotate(); render(); },
  };
}
