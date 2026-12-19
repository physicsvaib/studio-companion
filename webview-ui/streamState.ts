import { IncrementalMarkdownState, renderMarkdownIncremental } from './markdown';
import type { MarkdownHooks } from './markdown';
import { appendChatMessage, attachMsgHoverActions } from './sessionRestore';
import type { AppendHooks } from './sessionRestore';
import { createStreamMetrics, createThinkCardController, setGeneratingUiState } from './streamUiDom';
import type { WebviewUiRefs } from './webviewHandlers';

export function createStreamController(opts: {
  refs: WebviewUiRefs;
  liveStatus: HTMLDivElement;
  liveTimer: HTMLSpanElement;
  mdHooks: MarkdownHooks;
  appendHooks: AppendHooks;
  scrollToBottomIfPinned: () => void;
}) {
  const { refs, liveStatus, liveTimer, mdHooks, appendHooks, scrollToBottomIfPinned } = opts;
  const metrics = createStreamMetrics();
  const think = createThinkCardController(refs.chatLog);
  let generating = false;
  let timerInterval: number | null = null;
  let generationStartedAt = 0;
  let currentAssistantEl: HTMLDivElement | null = null;
  let currentAssistantRaw = '';
  let renderTimerId: number | null = null;
  let mdState: IncrementalMarkdownState = { committedLen: 0, committedHost: null, tailHost: null };

  const flushRender = () => {
    renderTimerId = null;
    think.flush();
    if (currentAssistantEl && currentAssistantRaw) renderMarkdownIncremental(currentAssistantEl, currentAssistantRaw, mdHooks, mdState);
    scrollToBottomIfPinned();
  };

  const scheduleFlush = () => {
    if (renderTimerId !== null) return;
    const tailLen = currentAssistantRaw.length - mdState.committedLen;
    const delay = tailLen > 4000 ? 80 : 16;
    renderTimerId = window.setTimeout(flushRender, delay);
  };

  const startTimer = (phase = 'WORKING') => {
    generationStartedAt = Date.now();
    refs.livePhase.textContent = phase;
    liveStatus.classList.remove('hidden');
    if (timerInterval !== null) clearInterval(timerInterval);
    timerInterval = window.setInterval(() => {
      const elapsed = (Date.now() - generationStartedAt) / 1000;
      const { firstTokenAt, lastTokenAt, streamChunks, streamChars } = metrics.snapshot();
      if (!firstTokenAt) { liveTimer.textContent = `${elapsed.toFixed(1)}s · waiting 1st tok`; return; }
      const estTok = Math.max(streamChunks, Math.round(streamChars / 4));
      const genSec = Math.max(0.25, (Date.now() - firstTokenAt) / 1000);
      const tps = (estTok / genSec).toFixed(1);
      const idleSec = (Date.now() - lastTokenAt) / 1000;
      liveTimer.textContent = idleSec >= 5 ? `${elapsed.toFixed(1)}s · ${estTok} tok (${tps} tok/s) · idle ${Math.round(idleSec)}s` : `${elapsed.toFixed(1)}s · ${estTok} tok · ${tps} tok/s`;
    }, 250);
  };

  const stopTimer = () => {
    if (timerInterval !== null) { clearInterval(timerInterval); timerInterval = null; }
    liveStatus.classList.add('hidden');
  };

  const resetStream = () => {
    if (renderTimerId !== null) { window.clearTimeout(renderTimerId); renderTimerId = null; }
    think.reset();
    currentAssistantEl = null;
    currentAssistantRaw = '';
    metrics.reset();
    mdState = { committedLen: 0, committedHost: null, tailHost: null };
  };

  return {
    isGenerating: () => generating,
    startTimer,
    stopTimer,
    resetStream,
    onReasoningToken: (delta: string) => { metrics.recordToken(delta); refs.livePhase.textContent = 'THINKING'; think.append(delta); scheduleFlush(); },
    onStreamToken: (delta: string) => {
      metrics.recordToken(delta);
      think.close(true);
      if (!currentAssistantEl) currentAssistantEl = appendChatMessage(refs.chatLog, 'assistant', '', appendHooks);
      currentAssistantRaw += delta;
      scheduleFlush();
    },
    onAssistantTurnEnd: () => {
      if (renderTimerId !== null) { window.clearTimeout(renderTimerId); renderTimerId = null; }
      flushRender();
      if (currentAssistantEl && currentAssistantRaw.trim()) attachMsgHoverActions(currentAssistantEl, 'assistant', currentAssistantRaw, appendHooks);
      think.close(false);
      resetStream();
    },
    onGenerationStart: (phase?: string) => { generating = true; setGeneratingUiState(refs, true); resetStream(); startTimer(phase || 'WORKING'); },
    onGenerationEnd: () => { if (renderTimerId !== null) { window.clearTimeout(renderTimerId); renderTimerId = null; } flushRender(); generating = false; setGeneratingUiState(refs, false); stopTimer(); resetStream(); },
  };
}
