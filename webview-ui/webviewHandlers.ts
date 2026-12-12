import { collapseOlderToolCards } from './toolCards';
import { renderExpressEscalationCard, renderExpressPushCard } from './expressCards';
import type { CardContext } from './expressCards';
import { renderDoubtCard } from './doubtCard';
import { renderCompactedCard, renderTurnCompleteCard } from './summaryCards';
import { renderExpressPlanCard } from './expressPlanCard';
import { AppendHooks, appendChatMessage, restoreSessionMessages } from './sessionRestore';
import { handleToolFinish, handleToolOutput, handleToolStart } from './toolMessageHandlers';
import { applyContextUsage, applyMicState, applyThemeMessage } from './uiStatusHandlers';

export interface WebviewUiRefs {
  modelSelect: HTMLSelectElement;
  loadBtn: HTMLButtonElement;
  modeSelect: HTMLSelectElement;
  methodologySelect: HTMLSelectElement;
  chatLog: HTMLElement;
  livePhase: HTMLSpanElement;
  liveStatusText: HTMLSpanElement;
  expressProgressBar: HTMLDivElement;
  epbLabel: HTMLSpanElement;
  epbAttempt: HTMLSpanElement;
  epbFill: HTMLDivElement;
  micBtn: HTMLButtonElement;
  sendBtn: HTMLButtonElement;
  promptInput: HTMLTextAreaElement;
  contextMeterBtn: HTMLButtonElement;
  meterFill: HTMLSpanElement;
  meterLabel: HTMLSpanElement;
  contextBreakdown: HTMLDivElement;
  compactNowBtn: HTMLButtonElement;
}

export interface HandlerCallbacks {
  refs: WebviewUiRefs;
  cardCtx: CardContext;
  appendHooks: AppendHooks;
  toolCardEls: Map<string, HTMLDetailsElement>;
  onModels: (models: any[], selectedId?: string) => void;
  onWorkspaceFiles: (files: string[]) => void;
  onPersonas: (personas: any[]) => void;
  onAttachments: (msg: any) => void;
  onChangedFiles: (files: any[], isExpress: boolean) => void;
  onSelection: (sel: any) => void;
  onShowEmptyState: () => void;
  onResetStreamState: () => void;
  onStreamToken: (delta: string) => void;
  onReasoningToken: (delta: string) => void;
  onAssistantTurnEnd: () => void;
  onGenerationStart: (phase?: string) => void;
  onGenerationEnd: () => void;
  onStartTimer: (phase?: string) => void;
  onStopTimer: () => void;
  isGenerating: () => boolean;
  onAutoResize: () => void;
  onForceScroll: () => void;
  onSetActivePlanActions: (el: HTMLElement | null) => void;
}

export function handleExtensionMessage(msg: any, cb: HandlerCallbacks) {
  const { refs } = cb;
  switch (msg.type) {
    case 'initMode':
      refs.modeSelect.value = msg.mode || 'manual';
      if (msg.methodology) refs.methodologySelect.value = msg.methodology;
      break;
    case 'restoreSession': {
      const sess = msg.session;
      if (!sess) break;
      if (sess.mode) refs.modeSelect.value = sess.mode;
      if (sess.methodology) refs.methodologySelect.value = sess.methodology;
      cb.onResetStreamState();
      cb.toolCardEls.clear();
      restoreSessionMessages(refs.chatLog, Array.isArray(sess.uiMessages) ? sess.uiMessages : [], cb.appendHooks, cb.onShowEmptyState, cb.onForceScroll);
      break;
    }
    case 'models': cb.onModels(msg.models || [], msg.selectedModelId); break;
    case 'modelBusy': refs.loadBtn.disabled = msg.busy; break;
    case 'workspaceFiles': cb.onWorkspaceFiles(Array.isArray(msg.files) ? msg.files : []); break;
    case 'personas': cb.onPersonas(Array.isArray(msg.personas) ? msg.personas : []); break;
    case 'themeChanged': applyThemeMessage(msg); break;
    case 'micState': applyMicState(msg, refs.micBtn); break;
    case 'sttTranscript': {
      const t = String(msg.text || '').trim();
      if (t) {
        refs.promptInput.value = refs.promptInput.value ? `${refs.promptInput.value.trimEnd()} ${t}` : t;
        cb.onAutoResize();
        refs.promptInput.focus();
      }
      break;
    }
    case 'attachmentsUpdated': cb.onAttachments(msg); break;
    case 'changedFilesUpdated': cb.onChangedFiles(msg.files || [], Boolean(msg.isExpress)); break;
    case 'selectionAttached': cb.onSelection(msg.selection); break;
    case 'contextUsage': applyContextUsage(msg, refs); break;
    case 'methodologyDoubt': renderDoubtCard(msg, cb.cardCtx); break;
    case 'expressPushReady': renderExpressPushCard(msg, cb.cardCtx); break;
    case 'expressPlanReady': renderExpressPlanCard(msg, cb.cardCtx, cb.onSetActivePlanActions); break;
    case 'expressProgress': {
      refs.expressProgressBar.classList.remove('hidden');
      const idx = Number(msg.taskIndex || 0) + 1;
      const total = Math.max(1, Number(msg.totalTasks || 1));
      refs.epbLabel.textContent = `Task ${idx}/${total}: ${msg.title}`;
      refs.epbAttempt.textContent = `Attempt ${msg.attempt}/3`;
      refs.epbFill.style.width = `${Math.round((idx / total) * 100)}%`;
      const banner = document.createElement('div');
      banner.className = 'express-progress';
      banner.textContent = `Task ${idx}/${total} (Attempt ${msg.attempt}/3) · ${msg.title}`;
      refs.chatLog.appendChild(banner);
      cb.cardCtx.scrollToBottomIfPinned();
      break;
    }
    case 'expressEscalation': renderExpressEscalationCard(msg, cb.cardCtx); break;
    case 'compacting':
      refs.compactNowBtn.disabled = Boolean(msg.active);
      if (msg.active) { refs.liveStatusText.textContent = 'Compacting conversation with LLM...'; cb.onStartTimer('COMPACT'); }
      else if (!cb.isGenerating()) cb.onStopTimer();
      break;
    case 'compacted': renderCompactedCard(msg.result, refs.chatLog); cb.cardCtx.scrollToBottomIfPinned(); break;
    case 'prefillPrompt': cb.cardCtx.prefillAndFocus(msg.text || ''); break;
    case 'generationStart': cb.onGenerationStart(msg.phase); break;
    case 'agentStatus':
      if (msg.phase) refs.livePhase.textContent = msg.phase;
      refs.liveStatusText.textContent = msg.status || 'Working...';
      break;
    case 'reasoningToken': cb.onReasoningToken(msg.delta); break;
    case 'streamToken': cb.onStreamToken(msg.delta); break;
    case 'assistantTurnEnd': cb.onAssistantTurnEnd(); break;
    case 'toolStart': handleToolStart(msg, cb); break;
    case 'toolOutput': handleToolOutput(msg, cb); break;
    case 'toolFinish': handleToolFinish(msg, cb); break;
    case 'turnComplete': renderTurnCompleteCard(msg, cb.cardCtx); break;
    case 'generationEnd': cb.onGenerationEnd(); collapseOlderToolCards(refs.chatLog); break;
    case 'info': appendChatMessage(refs.chatLog, 'info', msg.message, cb.appendHooks); cb.cardCtx.scrollToBottomIfPinned(); break;
    case 'error': appendChatMessage(refs.chatLog, 'error', msg.message, cb.appendHooks); cb.cardCtx.scrollToBottomIfPinned(); break;
  }
}
