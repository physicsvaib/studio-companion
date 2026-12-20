import { applyTtsState, enqueueTtsAudio, stopTtsPlayback, syncTtsControlsVisibility } from './ttsPlayer';
import { collapseOlderToolCards } from './toolCards';
import { renderExpressEscalationCard, renderExpressPushCard } from './expressCards';
import { renderDoubtCard } from './doubtCard';
import { renderCompactedCard, renderTurnCompleteCard } from './summaryCards';
import { renderExpressPlanCard } from './expressPlanCard';
import { appendChatMessage } from './sessionRestore';
import { handleToolFinish, handleToolOutput, handleToolStart } from './toolMessageHandlers';
import { applyContextUsage, applyMicState, applyThemeMessage } from './uiStatusHandlers';
import { applyUiSettings } from './settingsPanel';
import { handleAttentionAlert, handleExpressProgress, handleRestoreSession, updateCustomPipelineOptions } from './webviewSessionHandlers';
import type { HandlerCallbacks, WebviewUiRefs } from './webviewTypes';

export type { HandlerCallbacks, WebviewUiRefs };

let micBaseText: string | null = null;

function applyTranscriptText(refs: WebviewUiRefs, text: string, cb: HandlerCallbacks, finalize: boolean) {
  const t = text.trim();
  if (!t) return;
  const base = micBaseText ?? refs.promptInput.value.trimEnd();
  refs.promptInput.value = base ? `${base} ${t}` : t;
  cb.onAutoResize();
  const end = refs.promptInput.value.length;
  refs.promptInput.setSelectionRange(end, end);
  refs.promptInput.scrollTop = refs.promptInput.scrollHeight;
  if (finalize) { micBaseText = null; refs.promptInput.focus(); }
}

export function handleExtensionMessage(msg: any, cb: HandlerCallbacks) {
  const { refs } = cb;
  switch (msg.type) {
    case 'initMode':
      refs.modeSelect.value = [...refs.modeSelect.options].some((o) => o.value === msg.mode) ? msg.mode : 'manual';
      if (msg.methodology) refs.methodologySelect.value = msg.methodology;
      syncTtsControlsVisibility(refs);
      break;
    case 'pipelines': updateCustomPipelineOptions(refs.modeSelect, Array.isArray(msg.pipelines) ? msg.pipelines : []); break;
    case 'restoreSession': handleRestoreSession(msg.session, cb); break;
    case 'models': cb.onModels(msg.models || [], msg.selectedModelId); break;
    case 'modelBusy': refs.loadBtn.disabled = msg.busy; break;
    case 'workspaceFiles': cb.onWorkspaceFiles(Array.isArray(msg.files) ? msg.files : []); break;
    case 'personas': cb.onPersonas(Array.isArray(msg.personas) ? msg.personas : []); break;
    case 'themeChanged': applyThemeMessage(msg); break;
    case 'uiSettings': applyUiSettings(msg.settings); cb.onUiSettings?.(msg.settings); break;
    case 'loadingGamePack': cb.onLoadingGamePack?.(msg.pack, typeof msg.requestId === 'number' ? msg.requestId : undefined); break;
    case 'micState':
      if (msg.state === 'recording' && micBaseText === null) micBaseText = refs.promptInput.value.trimEnd();
      else if (msg.state === 'idle') micBaseText = null;
      applyMicState(msg, refs.micBtn);
      break;
    case 'sttPartial': applyTranscriptText(refs, String(msg.text || ''), cb, false); break;
    case 'sttTranscript': applyTranscriptText(refs, String(msg.text || ''), cb, true); break;
    case 'ttsState': applyTtsState(refs, Boolean(msg.enabled), typeof msg.speed === 'number' ? msg.speed : undefined); break;
    case 'ttsAudio': enqueueTtsAudio(String(msg.dataUrl || ''), typeof msg.speed === 'number' ? msg.speed : undefined, (e) => { appendChatMessage(refs.chatLog, 'error', e, cb.appendHooks); cb.cardCtx.scrollToBottomIfPinned(); }); break;
    case 'ttsStop': stopTtsPlayback(); break;
    case 'attachmentsUpdated': cb.onAttachments(msg); break;
    case 'changedFilesUpdated': cb.onChangedFiles(msg.files || [], Boolean(msg.isExpress)); break;
    case 'selectionAttached': cb.onSelection(msg.selection); break;
    case 'contextUsage': applyContextUsage(msg, refs); break;
    case 'interactiveDoubt':
    case 'methodologyDoubt': renderDoubtCard(msg, cb.cardCtx); break;
    case 'expressPushReady': renderExpressPushCard(msg, cb.cardCtx); break;
    case 'expressPlanReady': renderExpressPlanCard(msg, cb.cardCtx, cb.onSetActivePlanActions); break;
    case 'expressProgress': handleExpressProgress(msg, cb); break;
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
    case 'attentionAlert': handleAttentionAlert(msg, cb.onForceScroll); break;
    case 'clearAttention': document.getElementById('attentionBanner')?.classList.add('hidden'); break;
    case 'info': appendChatMessage(refs.chatLog, msg.level === 'warn' ? 'warn' : msg.level === 'error' ? 'error' : 'info', msg.message, cb.appendHooks); cb.cardCtx.scrollToBottomIfPinned(); break;
    case 'warn': appendChatMessage(refs.chatLog, 'warn', msg.message, cb.appendHooks); cb.cardCtx.scrollToBottomIfPinned(); break;
    case 'error': appendChatMessage(refs.chatLog, 'error', msg.message, cb.appendHooks); cb.cardCtx.scrollToBottomIfPinned(); break;
  }
}
