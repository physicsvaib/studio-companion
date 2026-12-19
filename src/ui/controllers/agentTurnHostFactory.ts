import { AgentMode, ChatContentPart, MethodologyMode, ToolCall } from '../../infra/llm/types';
import { AgentTurnHost } from '../runners/agentTurnRunner';
import { ProviderContext } from './providerHosts';

export function appendUserTurnToHistory(ctx: ProviderContext, userText: string): void {
  const turnImages = [...ctx.attachments.attachedImages];
  if (turnImages.length > 0) {
    const parts: ChatContentPart[] = [
      { type: 'text', text: userText },
      ...turnImages.map((img) => ({ type: 'image_url' as const, image_url: { url: img.dataUrl } })),
    ];
    ctx.sessionCtrl.history.push({ role: 'user', content: parts });
    ctx.attachments.attachedImages = [];
    ctx.attachments.emitAttachments();
    return;
  }
  ctx.sessionCtrl.history.push({ role: 'user', content: userText });
}

export function createAgentTurnHost(opts: {
  ctx: ProviderContext;
  mode: AgentMode;
  methodology: MethodologyMode;
  abortController: AbortController;
  setPendingEscalation: (fn?: (d: { action: 'retry' | 'skip' | 'stop'; guidance?: string }) => void) => void;
}): AgentTurnHost {
  const { ctx, mode, methodology, abortController, setPendingEscalation } = opts;
  return {
    client: ctx.client,
    diffProvider: ctx.diffProvider,
    uiMessages: ctx.sessionCtrl.uiMessages,
    history: ctx.sessionCtrl.history,
    get lastPromptTokens() { return ctx.sessionCtrl.lastPromptTokens; },
    set lastPromptTokens(v: number | null) { ctx.sessionCtrl.lastPromptTokens = v; },
    currentMethodology: methodology,
    recordSnapshots: (tId, snaps) => ctx.sessionCtrl.recordSnapshots(tId, snaps, mode),
    requestApproval: (call: ToolCall) => new Promise<boolean>((r) => {
      if (abortController.signal.aborted) { r(false); return; }
      const onAbort = () => { ctx.pendingApprovals.delete(call.id); r(false); };
      abortController.signal.addEventListener('abort', onAbort, { once: true });
      ctx.pendingApprovals.set(call.id, (ok) => { abortController.signal.removeEventListener('abort', onAbort); r(ok); });
    }),
    requestEscalation: (info) => new Promise((r) => { setPendingEscalation(r); ctx.post({ type: 'expressEscalation', ...info }); }),
    consumeSteeringMessages: () => ctx.steeringQueue.splice(0, ctx.steeringQueue.length),
    registerSteerInterrupt: (fn) => ctx.setSteerInterrupt?.(fn),
    getCurrentMode: () => ctx.getMode(),
    emitContextUsage: ctx.emitContextUsage,
    post: ctx.post,
    notifyUser: ctx.notifyUser,
    focusChatView: ctx.focusChatView,
    onCompactNeeded: () => ctx.runCompaction(),
    maxTokens: ctx.modelsCtrl.getActiveContextLength(),
    autoCompactThreshold: ctx.modelsCtrl.contextConfig.auto_compact_threshold,
  };
}
