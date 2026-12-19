import { getRuntimeHost } from '../../core/host/runtimeHost';
import { runAutoStateMachine } from '../../engine/modes/auto/autoStateMachine';
import { AutoTaskLedger } from '../../engine/modes/auto/taskLedger';
import { ProviderContext } from '../controllers/providerContext';
import { createRunnerPostWithHistory, finalizeStateMachineTurn } from './runnerHelpers';

export async function runAutoTurn(
  ctx: ProviderContext,
  modelId: string,
  text: string,
  resumeLedger?: AutoTaskLedger | null,
  extraContext = ''
): Promise<boolean> {
  const root = getRuntimeHost().getWorkspaceRoot();
  if (!root) return false;

  const turnId = `auto_${Date.now()}`;
  ctx.sessionCtrl.markCheckpoint(turnId);
  ctx.sessionCtrl.uiMessages.push({ type: 'user', text });
  const ac = new AbortController();
  ctx.setAbortController(ac);
  ctx.post({ type: 'generationStart', turnId, phase: resumeLedger ? 'RESUME' : 'AUTO' });

  const { post } = createRunnerPostWithHistory(ctx);

  try {
    const fullGoal = extraContext ? `${text}\n\n${extraContext}` : text;
    const res = await runAutoStateMachine(
      {
        client: ctx.client,
        modelId,
        root,
        signal: ac.signal,
        post,
        recordSnapshots: (snaps) => ctx.sessionCtrl.recordSnapshots(turnId, snaps, 'auto'),
      },
      fullGoal,
      resumeLedger
    );
    return await finalizeStateMachineTurn(ctx, turnId, 'auto', res);
  } catch (err) {
    if (!(err instanceof Error && err.name === 'AbortError')) {
      const m = err instanceof Error ? err.message : String(err);
      post({ type: 'error', message: `Auto state machine error: ${m}` });
    }
    return true;
  } finally {
    ctx.setAbortController(undefined);
    ctx.post({ type: 'generationEnd', turnId });
    await ctx.persistSession();
  }
}
