import { getRuntimeHost } from '../../core/host/runtimeHost';
import { ProbeLedger } from '../../engine/modes/probe/probeLedger';
import { runProbeStateMachine } from '../../engine/modes/probe/probeStateMachine';
import { ProviderContext } from '../controllers/providerContext';
import { createRunnerPostWithHistory, finalizeStateMachineTurn } from './runnerHelpers';

export async function runProbeTurn(
  ctx: ProviderContext,
  modelId: string,
  text: string,
  resumeLedger?: ProbeLedger | null,
  extraContext = ''
): Promise<boolean> {
  const root = getRuntimeHost().getWorkspaceRoot();
  if (!root) return false;

  const turnId = `probe_${Date.now()}`;
  ctx.sessionCtrl.markCheckpoint(turnId);
  ctx.sessionCtrl.uiMessages.push({ type: 'user', text });
  const ac = new AbortController();
  ctx.setAbortController(ac);
  ctx.post({ type: 'generationStart', turnId, phase: resumeLedger ? 'RESUME' : 'PROBE' });

  const { post } = createRunnerPostWithHistory(ctx);

  try {
    const fullGoal = extraContext ? `${text}\n\n${extraContext}` : text;
    const res = await runProbeStateMachine(
      {
        client: ctx.client,
        modelId,
        root,
        signal: ac.signal,
        post,
        recordSnapshots: (snaps) => ctx.sessionCtrl.recordSnapshots(turnId, snaps, 'probe'),
      },
      fullGoal,
      resumeLedger
    );
    return await finalizeStateMachineTurn(ctx, turnId, 'probe', res);
  } catch (err) {
    if (!(err instanceof Error && err.name === 'AbortError')) {
      const m = err instanceof Error ? err.message : String(err);
      post({ type: 'error', message: `Probe state machine error: ${m}` });
    }
    return true;
  } finally {
    ctx.setAbortController(undefined);
    ctx.post({ type: 'generationEnd', turnId });
    await ctx.persistSession();
  }
}
