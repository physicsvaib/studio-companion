import { appendUserQuery } from '../../infra/storage/scratchpadLogs';
import { logError } from '../../core/logging/logger';
import { AgentMode, MethodologyMode } from '../../infra/llm/types';
import { markLastEditedCompleted, restoreSessionScratchFiles } from '../../infra/storage/scratchpad';
import { allowCommandPrefix } from '../../core/permissions/permissions';
import { executeExpressPlan, handlePushSelfChanges } from '../runners/expressRunner';
import { MessageRouterHost, showWebviewErrorToast } from '../sidebar/messageRouter';
import { ProviderContext, createExpressHost } from './providerContext';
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
    setMode: (m) => { ctx.setMode(m); ctx.emitContextUsage(); ctx.sessionCtrl.emitChangedFiles(m); if (ctx.sessionCtrl.currentSessionId) void ctx.persistSession(); },
    setMethodology: (m) => { ctx.setMethodology(m); ctx.emitContextUsage(); if (ctx.sessionCtrl.currentSessionId) void ctx.persistSession(); },
    selectModel: (id) => { ctx.modelsCtrl.selectedModelId = id; ctx.emitContextUsage(); if (ctx.sessionCtrl.currentSessionId) void ctx.persistSession(); },
    refreshModels: ctx.refreshModels,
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
    undoChangedFile: async (p) => {
      if (await ctx.sessionCtrl.changedFiles.undo(p)) {
        ctx.sessionCtrl.emitChangedFiles(ctx.getMode()); void ctx.persistSession();
        ctx.post({ type: 'info', message: `Reverted ${p}.` });
      }
    },
    keepAllChangedFiles: () => { ctx.sessionCtrl.changedFiles.clear(); ctx.sessionCtrl.emitChangedFiles(ctx.getMode()); void markLastEditedCompleted(); void ctx.persistSession(); },
    undoAllChangedFiles: async () => {
      const count = await ctx.sessionCtrl.changedFiles.undoAll();
      ctx.sessionCtrl.emitChangedFiles(ctx.getMode()); void ctx.persistSession();
      ctx.post({ type: 'info', message: `Reverted ${count} file(s).` });
    },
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
    showSessions: () => ctx.sessionCtrl.showSessions({
      persist: ctx.persistSession, reset: ctx.resetSession,
      onSelect: async (s) => {
        ctx.getAbortController()?.abort();
        await restoreSessionScratchFiles(s.scratchPad);
        ctx.setAwaitingExpressPlanConfirm(false);
        ctx.sessionCtrl.applyLoadedSession(s, (m, meth, mod) => { ctx.setMode(m); ctx.setMethodology(meth); if (mod) ctx.modelsCtrl.selectedModelId = mod; });
        ctx.post({ type: 'initMode', mode: ctx.getMode(), methodology: ctx.getMethodology() });
        ctx.post({ type: 'restoreSession', session: { id: ctx.sessionCtrl.currentSessionId, title: s.title, mode: ctx.getMode(), methodology: ctx.getMethodology(), uiMessages: ctx.sessionCtrl.uiMessages } });
        if (ctx.modelsCtrl.selectedModelId) ctx.post({ type: 'models', models: ctx.modelsCtrl.models, selectedModelId: ctx.modelsCtrl.selectedModelId });
        ctx.sessionCtrl.emitChangedFiles(ctx.getMode()); ctx.emitContextUsage();
      },
    }),
    revertTurn: (id) => ctx.sessionCtrl.revertTurn(id, ctx.getMode(), ctx.getMethodology()),
    sendMessage: (msg) => ctx.handleUserMessage(String(msg.modelId || ctx.modelsCtrl.selectedModelId), (msg.mode as AgentMode) || ctx.getMode(), (msg.methodology as MethodologyMode) || ctx.getMethodology(), String(msg.text || ''), msg.attachment),
    steerMessage: (text) => {
      const steer = text.trim();
      if (steer.startsWith('/')) {
        ctx.post({ type: 'info', message: `Slash command "${steer.split(/\s+/)[0]}" cannot run mid-turn. Stop the current turn first.` });
        return;
      }
      if (steer && ctx.getAbortController()) {
        ctx.steeringQueue.push(steer);
        ctx.sessionCtrl.uiMessages.push({ type: 'user', text: `[Steering] ${steer}` });
        void appendUserQuery('STEERING', steer, ctx.getMode());
        ctx.post({ type: 'info', message: `⚡ Steering sent to model: "${steer.slice(0, 80)}"` });
        ctx.triggerSteerInterrupt?.();
      }
    },
    stopGeneration: () => ctx.getAbortController()?.abort(),
    clearChat: async () => {
      ctx.getAbortController()?.abort(); await ctx.persistSession();
      ctx.setStickyPersonaId(null); ctx.setActiveExpressPersona(null);
      ctx.steeringQueue.length = 0;
      for (const fn of ctx.pendingApprovals.values()) fn(false);
      ctx.pendingApprovals.clear();
      ctx.setPendingDoubt(undefined); ctx.setPendingEscalation(undefined);
      ctx.attachments.clearManualAndImages(); ctx.resetSession();
      ctx.attachments.emitAttachments(); ctx.emitContextUsage();
    },
    toggleMic: () => toggleMicRecording(ctx.micRecorder, ctx.post),
    post: ctx.post,
    logWebviewError: (message, stack) => { logError('WebviewUI', stack ? `${message}\n${stack}` : message); showWebviewErrorToast(message); },
  };
}
