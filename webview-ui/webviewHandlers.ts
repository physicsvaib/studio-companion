import { collapseOlderToolCards } from './toolCards';
import { renderExpressEscalationCard, renderExpressPushCard } from './expressCards';
import type { CardContext } from './expressCards';
import { renderDoubtCard } from './doubtCard';
import { renderCompactedCard, renderTurnCompleteCard } from './summaryCards';
import { renderExpressPlanCard } from './expressPlanCard';
import { AppendHooks, appendChatMessage, restoreSessionMessages } from './sessionRestore';
import { handleToolFinish, handleToolOutput, handleToolStart } from './toolMessageHandlers';
import { applyContextUsage, applyMicState, applyThemeMessage } from './uiStatusHandlers';
import { applyUiSettings } from './settingsPanel';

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
  onSeedPromptHistory?: (items: any[]) => void;
  onSetActivePlanActions: (el: HTMLElement | null) => void;
}

function updateCustomPipelineOptions(modeSelect: HTMLSelectElement, pipelines: Array<{ id: string; name: string; description?: string }>) {
  const prev = modeSelect.value;
  modeSelect.querySelector('optgroup[data-custom-pipelines]')?.remove();
  if (pipelines.length === 0) return;
  const grp = document.createElement('optgroup');
  grp.label = 'Custom Pipelines';
  grp.setAttribute('data-custom-pipelines', '1');
  for (const p of pipelines) {
    const opt = document.createElement('option');
    opt.value = `pipeline:${p.id}`;
    opt.textContent = p.name;
    if (p.description) opt.title = p.description;
    grp.appendChild(opt);
  }
  modeSelect.appendChild(grp);
  if ([...modeSelect.options].some((o) => o.value === prev)) modeSelect.value = prev;
}

export function handleExtensionMessage(msg: any, cb: HandlerCallbacks) {
  const { refs } = cb;
  switch (msg.type) {
    case 'initMode':
      if ([...refs.modeSelect.options].some((o) => o.value === msg.mode)) refs.modeSelect.value = msg.mode;
      else refs.modeSelect.value = 'manual';
      if (msg.methodology) refs.methodologySelect.value = msg.methodology;
      break;
    case 'pipelines':
      updateCustomPipelineOptions(refs.modeSelect, Array.isArray(msg.pipelines) ? msg.pipelines : []);
      break;
    case 'restoreSession': {
      const sess = msg.session;
      if (!sess) break;
      if (sess.mode && [...refs.modeSelect.options].some((o) => o.value === sess.mode)) refs.modeSelect.value = sess.mode;
      if (sess.methodology) refs.methodologySelect.value = sess.methodology;
      cb.onResetStreamState();
      cb.toolCardEls.clear();
      const msgs = Array.isArray(sess.uiMessages) ? sess.uiMessages : [];
      cb.onSeedPromptHistory?.(msgs);
      restoreSessionMessages(refs.chatLog, msgs, cb.appendHooks, cb.onShowEmptyState, cb.onForceScroll);
      break;
    }
    case 'models': cb.onModels(msg.models || [], msg.selectedModelId); break;
    case 'modelBusy': refs.loadBtn.disabled = msg.busy; break;
    case 'workspaceFiles': cb.onWorkspaceFiles(Array.isArray(msg.files) ? msg.files : []); break;
    case 'personas': cb.onPersonas(Array.isArray(msg.personas) ? msg.personas : []); break;
    case 'themeChanged': applyThemeMessage(msg); break;
    case 'uiSettings': applyUiSettings(msg.settings); break;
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
    case 'interactiveDoubt':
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
    case 'attentionAlert': { const b = document.getElementById('attentionBanner'); const t = document.getElementById('attentionText'); const j = document.getElementById('attentionJumpBtn'); const d = document.getElementById('attentionDismissBtn'); if (b && t) { t.textContent = String(msg.message || 'Action needed'); b.classList.toggle('warn', msg.level === 'warn' || Boolean(msg.needsAction)); b.classList.remove('hidden'); if (j) j.onclick = () => { cb.onForceScroll(); b.classList.add('hidden'); }; if (d) d.onclick = () => b.classList.add('hidden'); } break; }
    case 'clearAttention': document.getElementById('attentionBanner')?.classList.add('hidden'); break;
    case 'info': appendChatMessage(refs.chatLog, 'info', msg.message, cb.appendHooks); cb.cardCtx.scrollToBottomIfPinned(); break;
    case 'error': appendChatMessage(refs.chatLog, 'error', msg.message, cb.appendHooks); cb.cardCtx.scrollToBottomIfPinned(); break;
  }
}
