import { IncrementalMarkdownState, renderMarkdownIncremental } from './markdown';
import type { MarkdownHooks } from './markdown';
import { appendChatMessage, attachMsgHoverActions } from './sessionRestore';
import type { AppendHooks } from './sessionRestore';
import { DEFAULT_PLACEHOLDER, STEERING_PLACEHOLDER } from './types';
import type { WebviewUiRefs } from './webviewHandlers';

const SEND_ICON = '<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M1.5 1.5l13 6.5-13 6.5 2-5.5 6-1-6-1-2-5.5z"/></svg>';
const STOP_ICON = '<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><rect x="3.5" y="3.5" width="9" height="9" rx="1.5"/></svg>';

export function createStreamController(opts: {
  refs: WebviewUiRefs;
  liveStatus: HTMLDivElement;
  liveTimer: HTMLSpanElement;
  mdHooks: MarkdownHooks;
  appendHooks: AppendHooks;
  scrollToBottomIfPinned: () => void;
}) {
  const { refs, liveStatus, liveTimer, mdHooks, appendHooks, scrollToBottomIfPinned } = opts;
  let generating = false;
  let timerInterval: number | null = null;
  let generationStartedAt = 0;
  let currentThinkEl: HTMLDetailsElement | null = null;
  let currentThinkBody: HTMLDivElement | null = null;
  let pendingThinkText = '';
  let currentAssistantEl: HTMLDivElement | null = null;
  let currentAssistantRaw = '';
  let renderTimerId: number | null = null;
  let mdState: IncrementalMarkdownState = { committedLen: 0, committedHost: null, tailHost: null };

  const flushThinkText = () => {
    if (pendingThinkText && currentThinkBody) {
      currentThinkBody.appendChild(document.createTextNode(pendingThinkText));
      pendingThinkText = '';
    }
  };

  const flushRender = () => {
    renderTimerId = null;
    flushThinkText();
    if (currentAssistantEl && currentAssistantRaw) {
      renderMarkdownIncremental(currentAssistantEl, currentAssistantRaw, mdHooks, mdState);
    }
    scrollToBottomIfPinned();
  };

  const scheduleFlush = () => {
    if (renderTimerId === null) {
      const tailLen = currentAssistantRaw.length - mdState.committedLen;
      const delay = tailLen > 4000 ? 80 : 16;
      renderTimerId = window.setTimeout(flushRender, delay);
    }
  };

  const startTimer = (phase = 'WORKING') => {
    generationStartedAt = Date.now();
    refs.livePhase.textContent = phase;
    liveStatus.classList.remove('hidden');
    if (timerInterval !== null) clearInterval(timerInterval);
    timerInterval = window.setInterval(() => {
      liveTimer.textContent = `${((Date.now() - generationStartedAt) / 1000).toFixed(1)}s`;
    }, 250);
  };

  const stopTimer = () => {
    if (timerInterval !== null) { clearInterval(timerInterval); timerInterval = null; }
    liveStatus.classList.add('hidden');
  };

  const resetStream = () => {
    if (renderTimerId !== null) { window.clearTimeout(renderTimerId); renderTimerId = null; }
    currentThinkEl = null; currentThinkBody = null; pendingThinkText = '';
    currentAssistantEl = null; currentAssistantRaw = '';
    mdState = { committedLen: 0, committedHost: null, tailHost: null };
  };

  return {
    isGenerating: () => generating,
    startTimer,
    stopTimer,
    resetStream,
    onReasoningToken: (delta: string) => {
      refs.livePhase.textContent = 'THINKING';
      if (!currentThinkEl) {
        currentThinkEl = document.createElement('details');
        currentThinkEl.className = 'think-card';
        currentThinkEl.innerHTML = '<summary>Thought process (click to expand)</summary><div class="think-body"></div>';
        currentThinkBody = currentThinkEl.querySelector('.think-body');
        refs.chatLog.appendChild(currentThinkEl);
      }
      pendingThinkText += delta;
      scheduleFlush();
    },
    onStreamToken: (delta: string) => {
      if (currentThinkEl) {
        flushThinkText();
        currentThinkEl.open = false; currentThinkEl = null; currentThinkBody = null;
      }
      if (!currentAssistantEl) currentAssistantEl = appendChatMessage(refs.chatLog, 'assistant', '', appendHooks);
      currentAssistantRaw += delta;
      scheduleFlush();
    },
    onAssistantTurnEnd: () => {
      if (renderTimerId !== null) { window.clearTimeout(renderTimerId); renderTimerId = null; }
      flushRender();
      if (currentAssistantEl && currentAssistantRaw.trim()) attachMsgHoverActions(currentAssistantEl, 'assistant', currentAssistantRaw, appendHooks);
      if (currentThinkEl) currentThinkEl.open = false;
      resetStream();
    },
    onGenerationStart: (phase?: string) => {
      generating = true;
      refs.sendBtn.innerHTML = STOP_ICON;
      refs.sendBtn.title = 'Stop generation';
      refs.promptInput.placeholder = STEERING_PLACEHOLDER;
      resetStream();
      refs.liveStatusText.textContent = 'Connecting to LM Studio...';
      startTimer(phase || 'WORKING');
    },
    onGenerationEnd: () => {
      if (renderTimerId !== null) { window.clearTimeout(renderTimerId); renderTimerId = null; }
      flushRender();
      generating = false;
      refs.sendBtn.innerHTML = SEND_ICON;
      refs.sendBtn.title = 'Send message';
      refs.promptInput.placeholder = DEFAULT_PLACEHOLDER;
      stopTimer();
      refs.expressProgressBar.classList.add('hidden');
      resetStream();
    },
  };
}
