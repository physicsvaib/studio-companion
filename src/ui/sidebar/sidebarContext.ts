import * as vscode from 'vscode';
import { LMStudioClient } from '../../infra/llm/client';
import { AgentMode, MethodologyMode } from '../../infra/llm/types';
import { NativeMicRecorder } from '../../infra/platform/stt';
import { ActivePersona } from '../../personas/personas';
import { DiffContentProvider } from '../../tools/diffProvider';
import { ModelController } from '../controllers/modelController';
import { ProviderContext } from '../controllers/providerHosts';
import { SessionController } from '../controllers/sessionController';
import { runUserMessagePipeline } from '../controllers/userMessagePipeline';
import { AttachmentManager } from '../workspace/attachments';

export interface SidebarStateAccess {
  client: LMStudioClient;
  diffProvider: DiffContentProvider;
  micRecorder: NativeMicRecorder;
  modelsCtrl: ModelController;
  sessionCtrl: SessionController;
  attachments: AttachmentManager;
  getMode: () => AgentMode;
  setMode: (m: AgentMode) => void;
  getMethodology: () => MethodologyMode;
  setMethodology: (m: MethodologyMode) => void;
  getAwaitingExpressPlanConfirm: () => boolean;
  setAwaitingExpressPlanConfirm: (v: boolean) => void;
  getActiveExpressPersona: () => ActivePersona | null;
  setActiveExpressPersona: (p: ActivePersona | null) => void;
  getStickyPersonaId: () => string | null;
  setStickyPersonaId: (id: string | null) => void;
  getAbortController: () => AbortController | undefined;
  setAbortController: (ac: AbortController | undefined) => void;
  steeringQueue: string[];
  getSteerInterrupt: () => (() => void) | undefined;
  setSteerInterrupt: (fn?: () => void) => void;
  pendingApprovals: Map<string, (approved: boolean) => void>;
  getPendingEscalation: () => ((d: { action: 'retry' | 'skip' | 'stop'; guidance?: string }) => void) | undefined;
  setPendingEscalation: (fn?: (d: { action: 'retry' | 'skip' | 'stop'; guidance?: string }) => void) => void;
  getPendingDoubt: () => ((ans: { skipped: boolean; selected: string[]; otherText: string }) => void) | undefined;
  setPendingDoubt: (fn?: (ans: { skipped: boolean; selected: string[]; otherText: string }) => void) => void;
  getGuidancePrompted: () => boolean;
  markGuidancePrompted: () => void;
  emitContextUsage: () => void;
  persistSession: () => Promise<void>;
  resetSession: () => void;
  refreshModels: () => Promise<void>;
  runCompaction: (focus?: string) => Promise<void>;
  post: (msg: unknown) => void;
  notifyUser: (level: 'info' | 'warn', msg: string, lbl?: string, fn?: () => void) => Promise<void>;
}

export function buildSidebarProviderContext(s: SidebarStateAccess): ProviderContext {
  const ctx: ProviderContext = {
    client: s.client,
    diffProvider: s.diffProvider,
    micRecorder: s.micRecorder,
    modelsCtrl: s.modelsCtrl,
    sessionCtrl: s.sessionCtrl,
    attachments: s.attachments,
    getMode: s.getMode,
    setMode: s.setMode,
    getMethodology: s.getMethodology,
    setMethodology: s.setMethodology,
    getAwaitingExpressPlanConfirm: s.getAwaitingExpressPlanConfirm,
    setAwaitingExpressPlanConfirm: s.setAwaitingExpressPlanConfirm,
    getActiveExpressPersona: s.getActiveExpressPersona,
    setActiveExpressPersona: s.setActiveExpressPersona,
    getStickyPersonaId: s.getStickyPersonaId,
    setStickyPersonaId: s.setStickyPersonaId,
    getAbortController: s.getAbortController,
    setAbortController: s.setAbortController,
    steeringQueue: s.steeringQueue,
    setSteerInterrupt: s.setSteerInterrupt,
    triggerSteerInterrupt: () => s.getSteerInterrupt()?.(),
    pendingApprovals: s.pendingApprovals,
    getPendingEscalation: s.getPendingEscalation,
    setPendingEscalation: s.setPendingEscalation,
    getPendingDoubt: s.getPendingDoubt,
    setPendingDoubt: s.setPendingDoubt,
    emitContextUsage: s.emitContextUsage,
    persistSession: s.persistSession,
    resetSession: s.resetSession,
    refreshModels: s.refreshModels,
    runCompaction: s.runCompaction,
    handleUserMessage: (m, mode, meth, txt, att) => runUserMessagePipeline({
      ctx,
      guidancePromptedThisSession: s.getGuidancePrompted(),
      onMarkGuidancePrompted: s.markGuidancePrompted,
      setPendingEscalation: s.setPendingEscalation,
    }, m, mode, meth, txt, att),
    post: s.post,
    notifyUser: s.notifyUser,
    focusChatView: () => vscode.commands.executeCommand('studioCompanion.chatView.focus'),
  };
  return ctx;
}
