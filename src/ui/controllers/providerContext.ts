import * as vscode from 'vscode';
import { ToolCall } from '../../infra/llm/types';
import { ActivePersona } from '../../personas/personas';
import { runProjectIndex } from '../../infra/storage/projectIndex';
import { runProjectRead } from '../../infra/storage/projectPad';
import { ExpressHost } from '../runners/expressRunner';
import { ProviderContext } from './providerContextTypes';
import { DEFAULT_QUALITY_CHECKS } from '../../engine/quality/qualityTarget';
import { SlashCommandHost } from './slashCommands';
import { runMethodologyDiscoveryStep } from './turnSetup';

export { ProviderContext } from './providerContextTypes';

export function createExpressHost(ctx: ProviderContext): ExpressHost {
  return {
    client: ctx.client,
    diffProvider: ctx.diffProvider,
    selectedModelId: ctx.modelsCtrl.selectedModelId,
    currentMethodology: ctx.getMethodology(),
    get awaitingExpressPlanConfirm() { return ctx.getAwaitingExpressPlanConfirm(); },
    set awaitingExpressPlanConfirm(val: boolean) { ctx.setAwaitingExpressPlanConfirm(val); },
    get activeExpressPersona() { return ctx.getActiveExpressPersona(); },
    set activeExpressPersona(val: ActivePersona | null) { ctx.setActiveExpressPersona(val); },
    getActiveContextLength: () => ctx.modelsCtrl.getActiveContextLength(),
    clearHistoryForExpress: () => { ctx.sessionCtrl.history = []; ctx.sessionCtrl.lastPromptTokens = null; },
    setAbortController: (ac) => ctx.setAbortController(ac),
    getTouchedFiles: () => ctx.sessionCtrl.changedFiles.getKeys(),
    recordSnapshots: (turnId, snaps) => ctx.sessionCtrl.recordSnapshots(turnId, snaps, ctx.getMode()),
    requestApproval: (call: ToolCall) => new Promise<boolean>((r) => ctx.pendingApprovals.set(call.id, r)),
    requestEscalation: (info) => new Promise((r) => { ctx.setPendingEscalation(r); ctx.post({ type: 'expressEscalation', ...info }); }),
    consumeSteeringMessages: () => ctx.steeringQueue.splice(0, ctx.steeringQueue.length),
    registerSteerInterrupt: (fn) => ctx.setSteerInterrupt?.(fn),
    runInteractiveDiscoveryIfNeeded: (m, t, c, sig) =>
      runMethodologyDiscoveryStep({
        client: ctx.client, modelId: m, methodology: ctx.getMethodology(),
        userPrompt: t, attachedContext: c, signal: sig, post: ctx.post,
        notifyUser: ctx.notifyUser, focusChatView: ctx.focusChatView,
        awaitDoubtAnswer: (s) => new Promise((resolve, reject) => {
          const onAbort = () => { ctx.setPendingDoubt(undefined); const e = new Error('Aborted'); e.name = 'AbortError'; reject(e); };
          if (s.aborted) { onAbort(); return; }
          s.addEventListener('abort', onAbort, { once: true });
          ctx.setPendingDoubt((ans) => { s.removeEventListener('abort', onAbort); resolve(ans); });
        }),
      }),
    emitContextUsage: () => ctx.emitContextUsage(),
    post: ctx.post,
    notifyUser: ctx.notifyUser,
    focusChatView: ctx.focusChatView,
  };
}

export function createSlashHost(ctx: ProviderContext): SlashCommandHost {
  return {
    selectedModelId: ctx.modelsCtrl.selectedModelId,
    get stickyPersonaId() { return ctx.getStickyPersonaId(); },
    set stickyPersonaId(v: string | null) { ctx.setStickyPersonaId(v); },
    setMode: ctx.setMode,
    getTouchedFiles: () => ctx.sessionCtrl.changedFiles.getKeys(),
    clearTouchedFiles: () => ctx.sessionCtrl.changedFiles.clear(),
    clearAttachments: () => ctx.attachments.clearManualAndImages(),
    resetActiveSessionView: ctx.resetSession,
    emitAttachments: () => ctx.attachments.emitAttachments(),
    emitContextUsage: ctx.emitContextUsage,
    runCompaction: ctx.runCompaction,
    runProjectRead: async () => {
      try {
        const res = await runProjectRead(ctx.client, ctx.modelsCtrl.selectedModelId, (status) => ctx.post({ type: 'agentStatus', status, phase: 'PROJECT_READ' }));
        ctx.post({ type: 'info', message: `project_pad updated: ${res.totalFiles} file(s) indexed (${res.updatedFiles} refreshed) across ${res.padFiles} pad file(s).` });
      } catch (err) {
        ctx.post({ type: 'error', message: `project_read failed: ${err instanceof Error ? err.message : String(err)}` });
      } finally { ctx.post({ type: 'agentStatus', status: '', phase: '' }); }
    },
    runProjectIndex: async () => {
      try {
        ctx.post({ type: 'agentStatus', status: 'Indexing workspace files...', phase: 'PROJECT_INDEX' });
        const res = await runProjectIndex();
        ctx.post({ type: 'info', message: `project_index updated: ${res.totalFiles} file(s) (+${res.added} added, ~${res.updated} updated, -${res.removed} removed).` });
      } catch (err) {
        ctx.post({ type: 'error', message: `project_index failed: ${err instanceof Error ? err.message : String(err)}` });
      } finally { ctx.post({ type: 'agentStatus', status: '', phase: '' }); }
    },
    exportChatMarkdown: () => import('./turnSetup').then((m) => m.exportChatTranscript(ctx.sessionCtrl.uiMessages, ctx.post)),
    persistCurrentSession: ctx.persistSession,
    post: ctx.post,
    getLlmClient: () => ctx.client,
    getActiveFilePath: () => vscode.window.activeTextEditor?.document.uri.fsPath,
    getQualityConfig: () => {
      const cfg = vscode.workspace.getConfiguration('studioCompanion');
      const raw = cfg.get<string[]>('qualityChecks');
      const checks = Array.isArray(raw) && raw.length > 0 ? raw.map((c) => String(c).trim()).filter(Boolean) : DEFAULT_QUALITY_CHECKS;
      const mode = cfg.get<string>('qualityCheckMode') === 'individual' ? 'individual' : 'combined';
      return { checks, mode };
    },
    recordSnapshots: (turnId, snaps) => ctx.sessionCtrl.recordSnapshots(turnId, snaps, ctx.getMode()),
    notifyInfo: (msg) => void ctx.notifyUser('info', msg),
  };
}
