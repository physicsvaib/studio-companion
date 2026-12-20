import { openContextInspectorDocument } from './contextViewer';
import { logError } from '../../core/logging/logger';
import { AgentMode, MethodologyMode } from '../../infra/llm/types';
import { markLastEditedCompleted } from '../../infra/storage/scratchpad';
import { allowCommandPrefix } from '../../core/permissions/permissions';
import { getOrGenerateLoadingPack } from '../../engine/context/loadingCompanionLlm';
import { executeExpressPlan, handlePushSelfChanges } from '../runners/expressRunner';
import { MessageRouterHost, showWebviewErrorToast } from '../sidebar/messageRouter';
import { ProviderContext, createExpressHost } from './providerContext';
import { applySelectedSession, clearActiveChat, steerActiveTurn } from './routerSessionActions';
import { undoAllFilesAndRecordHistory, undoFileAndRecordHistory } from './revertTracking';
import {
  emitPersonaList,
  emitWorkspaceFileList,
  insertCodeInEditor,
  openHandoffDoc,
  openWorkspaceFilePath,
  toggleMicRecording,
} from '../workspace/workspaceEvents';

export { ProviderContext, createExpressHost, createSlashHost } from './providerContext';

export function createRouterHost(ctx: ProviderContext, onReady: () => Promise<void>): MessageRouterHost {
  return {
    onReady,
    setMode: (m) => {
      const prev = ctx.getMode();
      ctx.setMode(m);
      ctx.emitContextUsage();
      ctx.sessionCtrl.emitChangedFiles(m);
      if (ctx.sessionCtrl.currentSessionId) void ctx.persistSession();
      if (prev !== m && ctx.getAbortController()) {
        ctx.steeringQueue.push(`[MODE SWITCHED]: User switched mode from "${prev}" to "${m}". Follow "${m}" mode immediately.`);
        ctx.post({ type: 'info', message: `⚡ Switched mode to ${m} mid-run.` });
        ctx.triggerSteerInterrupt?.();
      }
    },
    setMethodology: (m) => { ctx.setMethodology(m); ctx.emitContextUsage(); if (ctx.sessionCtrl.currentSessionId) void ctx.persistSession(); },
    selectModel: (id) => { ctx.modelsCtrl.selectedModelId = id; ctx.emitContextUsage(); if (ctx.sessionCtrl.currentSessionId) void ctx.persistSession(); },
    refreshModels: ctx.refreshModels,
    refreshLoadingGame: async (mode, requestId) => {
      const modelId = ctx.modelsCtrl.contextConfig.fast_model || ctx.modelsCtrl.selectedModelId;
      const pack = await getOrGenerateLoadingPack({ client: ctx.client, modelId, mode, forceRefresh: true });
      ctx.post({ type: 'loadingGamePack', pack, requestId });
    },
    loadModel: (id) => ctx.modelsCtrl.loadModel(id, ctx.emitContextUsage),
    unloadModel: (id) => ctx.modelsCtrl.unloadModel(id, ctx.emitContextUsage),
    toggleActiveFile: (en) => ctx.attachments.toggleActiveFile(en),
    attachUris: (uris) => ctx.attachments.attachUris(uris),
    attachDroppedContent: (n, c) => ctx.attachments.attachDroppedContent(n, c),
    pickFiles: () => ctx.attachments.pickFiles(),
    attachSelection: () => ctx.attachments.attachSelection(),
    emitWorkspaceFiles: () => emitWorkspaceFileList(ctx.post),
    emitPersonas: () => emitPersonaList(ctx.post),
    attachRelativePaths: (paths) => ctx.attachments.attachRelativePaths(paths),
    removeFile: (id) => ctx.attachments.removeFile(id),
    attachImage: (n, mt, d) => ctx.attachments.attachImage(n, mt, d),
    removeImage: (id) => ctx.attachments.removeImage(id),
    insertCode: insertCodeInEditor,
    openFile: openWorkspaceFilePath,
    openHandoff: openHandoffDoc,
    diffChangedFile: (p) => ctx.sessionCtrl.diffChangedFile(p, openWorkspaceFilePath),
    keepChangedFile: (p) => { ctx.sessionCtrl.changedFiles.keep(p); ctx.sessionCtrl.emitChangedFiles(ctx.getMode()); void ctx.persistSession(); },
    undoChangedFile: (p) => undoFileAndRecordHistory(ctx, p),
    keepAllChangedFiles: () => { ctx.sessionCtrl.changedFiles.clear(); ctx.sessionCtrl.emitChangedFiles(ctx.getMode()); void markLastEditedCompleted(); void ctx.persistSession(); },
    undoAllChangedFiles: () => undoAllFilesAndRecordHistory(ctx),
    approveExpressPlan: () => executeExpressPlan(createExpressHost(ctx)),
    cancelExpressPlan: () => { ctx.setAwaitingExpressPlanConfirm(false); ctx.post({ type: 'info', message: 'Express plan cancelled.' }); },
    pushExpressBranch: (b) => handlePushSelfChanges(createExpressHost(ctx), b),
    resolveDoubt: (ans) => { const fn = ctx.getPendingDoubt(); ctx.setPendingDoubt(undefined); fn?.(ans); },
    resolveEscalation: (d) => { const fn = ctx.getPendingEscalation(); ctx.setPendingEscalation(undefined); fn?.(d); },
    resolveApproval: async (callId, ok, alwaysAllow, command) => {
      if (ok && alwaysAllow && command) {
        const prefix = await allowCommandPrefix(command);
        if (prefix) ctx.post({ type: 'info', message: `Always allowing "${prefix} ..." in .studio_companion/config/permissions.json.` });
      }
      const fn = ctx.pendingApprovals.get(callId);
      if (fn) { ctx.pendingApprovals.delete(callId); fn(ok); }
    },
    compactNow: ctx.runCompaction,
    openContextConfig: () => ctx.modelsCtrl.openContextConfig(),
    viewContext: () => openContextInspectorDocument({ modelId: ctx.modelsCtrl.selectedModelId, mode: ctx.getMode(), methodology: ctx.getMethodology(), maxTokens: ctx.modelsCtrl.getActiveContextLength(), attachmentTokens: ctx.attachments.getEstimatedTokens(), lastPromptTokens: ctx.sessionCtrl.lastPromptTokens, history: ctx.sessionCtrl.history }),
    showSessions: () => ctx.sessionCtrl.showSessions({ persist: ctx.persistSession, reset: ctx.resetSession, onSelect: (s) => applySelectedSession(ctx, s) }),
    revertTurn: (id) => ctx.sessionCtrl.revertTurn(id, ctx.getMode(), ctx.getMethodology()),
    sendMessage: (msg) => ctx.handleUserMessage(String(msg.modelId || ctx.modelsCtrl.selectedModelId), (msg.mode as AgentMode) || ctx.getMode(), (msg.methodology as MethodologyMode) || ctx.getMethodology(), String(msg.text || ''), msg.attachment),
    steerMessage: (text) => steerActiveTurn(ctx, text),
    stopGeneration: () => ctx.getAbortController()?.abort(),
    clearChat: () => clearActiveChat(ctx),
    toggleMic: () => toggleMicRecording(ctx.micRecorder, ctx.post),
    post: ctx.post,
    logWebviewError: (message, stack) => { logError('WebviewUI', stack ? `${message}\n${stack}` : message); showWebviewErrorToast(message); },
  };
}
