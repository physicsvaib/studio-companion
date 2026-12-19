import { restoreSessionScratchFiles } from '../../infra/storage/scratchpad';
import { appendUserQuery } from '../../infra/storage/scratchpadLogs';
import { ChatSession } from '../../infra/storage/sessions';
import { ProviderContext } from './providerContext';

export async function applySelectedSession(ctx: ProviderContext, s: ChatSession): Promise<void> {
  ctx.getAbortController()?.abort();
  await restoreSessionScratchFiles(s.scratchPad);
  ctx.setAwaitingExpressPlanConfirm(false);
  ctx.sessionCtrl.applyLoadedSession(s, (m, meth, mod) => {
    ctx.setMode(m);
    ctx.setMethodology(meth);
    if (mod) ctx.modelsCtrl.selectedModelId = mod;
  });
  ctx.post({ type: 'initMode', mode: ctx.getMode(), methodology: ctx.getMethodology() });
  ctx.post({
    type: 'restoreSession',
    session: { id: ctx.sessionCtrl.currentSessionId, title: s.title, mode: ctx.getMode(), methodology: ctx.getMethodology(), uiMessages: ctx.sessionCtrl.uiMessages },
  });
  if (ctx.modelsCtrl.selectedModelId) {
    ctx.post({ type: 'models', models: ctx.modelsCtrl.models, selectedModelId: ctx.modelsCtrl.selectedModelId });
  }
  ctx.sessionCtrl.emitChangedFiles(ctx.getMode());
  ctx.emitContextUsage();
}

export function steerActiveTurn(ctx: ProviderContext, text: string): void {
  const steer = text.trim();
  if (steer.startsWith('/')) {
    ctx.post({ type: 'info', message: `Slash command "${steer.split(/\s+/)[0]}" cannot run mid-turn. Stop the current turn first.` });
    return;
  }
  if (!steer) return;
  ctx.steeringQueue.push(steer);
  ctx.sessionCtrl.uiMessages.push({ type: 'user', text: `[Steering] ${steer}` });
  void appendUserQuery('STEERING', steer, ctx.getMode());
  ctx.post({ type: 'info', message: `⚡ Steering sent to model: "${steer.slice(0, 80)}"` });
  ctx.triggerSteerInterrupt?.();
}

export async function clearActiveChat(ctx: ProviderContext): Promise<void> {
  ctx.getAbortController()?.abort();
  await ctx.persistSession();
  ctx.setStickyPersonaId(null);
  ctx.setActiveExpressPersona(null);
  ctx.steeringQueue.length = 0;
  for (const fn of ctx.pendingApprovals.values()) fn(false);
  ctx.pendingApprovals.clear();
  ctx.setPendingDoubt(undefined);
  ctx.setPendingEscalation(undefined);
  ctx.attachments.clearManualAndImages();
  ctx.resetSession();
  ctx.attachments.emitAttachments();
  ctx.emitContextUsage();
}
