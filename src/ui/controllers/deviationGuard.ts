import { detectIntentDeviation } from '../../engine/routing/intentDeviation';
import { defaultCheckpointStore } from '../../infra/storage/stateStore';
import { logInfo } from '../../core/logging/logger';
import { ProviderContext } from './providerContextTypes';

export async function clearOlderIntentIfDeviated(
  ctx: ProviderContext,
  modelId: string,
  newText: string,
): Promise<string> {
  const res = await detectIntentDeviation({
    client: ctx.client,
    modelId,
    history: ctx.sessionCtrl.history,
    newText,
  });
  if (!res.deviates) return '';
  ctx.setAwaitingExpressPlanConfirm(false);
  ctx.setActiveExpressPersona(null);
  ctx.sessionCtrl.history = ctx.sessionCtrl.history.filter(
    (m) => !(m.role === 'user' && typeof m.content === 'string' && m.content.startsWith('**Decomposed Plan'))
  );
  ctx.sessionCtrl.history.push({ role: 'user', content: res.supersedeNote });
  const cp = await defaultCheckpointStore.getActiveCheckpoint();
  if (cp) await defaultCheckpointStore.clearCheckpoint(cp.kind);
  logInfo('IntentGuard', `Cleared older intent: ${res.reason}`);
  ctx.post({ type: 'info', message: `Intent changed — cleared previous plan: ${res.reason}` });
  return res.supersedeNote;
}
