import * as vscode from 'vscode';
import { LMStudioClient } from '../../infra/llm/client';
import { AgentMode, MethodologyMode } from '../../infra/llm/types';
import { compactConversation } from '../../engine/context/compactor';
import { buildLocalLoadingPack } from '../../engine/context/loadingCompanion';
import { getOrGenerateLoadingPack } from '../../engine/context/loadingCompanionLlm';
import { failLoudly } from '../../core/logging/logger';
import { readThemeConfig } from '../../core/config/themeConfig';
import { generateSessionTitle, loadLatestSession } from '../../infra/storage/sessions';
import { ensureTerminalConfig } from '../../tools/tools';
import { ModelController } from '../controllers/modelController';
import { SessionController } from '../controllers/sessionController';
import { AttachmentManager } from '../workspace/attachments';
import { emitPersonaList, emitPipelineList, emitWorkspaceFileList } from '../workspace/workspaceEvents';

export interface SidebarLifecycleDeps {
  client: LMStudioClient;
  modelsCtrl: ModelController;
  sessionCtrl: SessionController;
  attachments: AttachmentManager;
  getMode: () => AgentMode;
  setMode: (m: AgentMode) => void;
  getMethodology: () => MethodologyMode;
  setMethodology: (m: MethodologyMode) => void;
  refreshModels: () => Promise<void>;
  emitContextUsage: () => void;
  persistSession: () => Promise<void>;
  post: (msg: unknown) => void;
}

export async function initializeSidebarView(deps: SidebarLifecycleDeps): Promise<void> {
  ensureTerminalConfig();
  await deps.modelsCtrl.reloadConfig();
  const cfg = vscode.workspace.getConfiguration('studioCompanion');
  if (!deps.sessionCtrl.sessionRestored) {
    deps.setMode(cfg.get<AgentMode>('defaultMode') || 'manual');
    deps.setMethodology(cfg.get<MethodologyMode>('defaultMethodology') || 'standard');
    deps.sessionCtrl.sessionRestored = true;
    const latest = await loadLatestSession();
    if (latest && ((latest.uiMessages?.length ?? 0) > 0 || (latest.history?.length ?? 0) > 0)) {
      deps.sessionCtrl.applyLoadedSession(latest, (m, meth, mod) => {
        deps.setMode(m);
        deps.setMethodology(meth);
        if (mod) deps.modelsCtrl.selectedModelId = mod;
      });
    }
  }
  const mode = deps.getMode();
  const methodology = deps.getMethodology();
  deps.post({ type: 'initMode', mode, methodology });
  deps.attachments.syncActiveFile();
  await deps.refreshModels();
  if (deps.modelsCtrl.models.length === 0) {
    deps.post({ type: 'info', message: 'LM Studio not detected or no models loaded. Start LM Studio local server (port 1234) and click Refresh.' });
  }
  if (deps.sessionCtrl.uiMessages.length > 0) {
    deps.post({
      type: 'restoreSession',
      session: { id: deps.sessionCtrl.currentSessionId, title: generateSessionTitle(deps.sessionCtrl.uiMessages, deps.sessionCtrl.history), mode, methodology, uiMessages: deps.sessionCtrl.uiMessages },
    });
  }
  deps.emitContextUsage();
  deps.sessionCtrl.emitChangedFiles(mode);
  void emitWorkspaceFileList(deps.post);
  void emitPersonaList(deps.post);
  void emitPipelineList(deps.post);
  const themeCfg = await readThemeConfig();
  deps.post({ type: 'themeChanged', theme: themeCfg.theme, fontFamily: themeCfg.fontFamily, overrides: themeCfg.overrides });
  if (cfg.get<boolean>('enableLoadingGame') ?? true) {
    deps.post({ type: 'loadingGamePack', pack: buildLocalLoadingPack() });
    const pulseModel = deps.modelsCtrl.contextConfig.fast_model || deps.modelsCtrl.selectedModelId;
    if (pulseModel) void getOrGenerateLoadingPack({ client: deps.client, modelId: pulseModel }).then((pack) => deps.post({ type: 'loadingGamePack', pack }));
  }
}

export async function runSidebarCompaction(deps: SidebarLifecycleDeps, customFocus?: string): Promise<void> {
  if (!deps.modelsCtrl.selectedModelId) { deps.post({ type: 'error', message: 'Select a model before compacting.' }); return; }
  if (deps.sessionCtrl.history.length < 2) { deps.post({ type: 'info', message: 'Conversation is already short enough—nothing to compact.' }); return; }
  deps.post({ type: 'compacting', active: true });
  try {
    const outcome = await compactConversation(deps.client, deps.modelsCtrl.selectedModelId, deps.sessionCtrl.history, customFocus);
    if (!outcome) return;
    deps.sessionCtrl.history = outcome.newHistory;
    deps.sessionCtrl.lastPromptTokens = null;
    deps.sessionCtrl.uiMessages.push({ type: 'compacted', compactResult: outcome.result });
    deps.post({ type: 'compacted', result: outcome.result });
    deps.emitContextUsage();
    await deps.persistSession();
  } catch (err) {
    failLoudly('Compaction', 'Conversation compaction failed', err, { postToWebview: deps.post });
  } finally {
    deps.post({ type: 'compacting', active: false });
  }
}
