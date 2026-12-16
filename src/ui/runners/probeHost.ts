import { refreshProjectPadFast } from '../../infra/storage/projectPad';
import { refreshProjectIndexFast } from '../../infra/storage/projectIndex';
import { getRuntimeHost } from '../../core/host/runtimeHost';
import { ProviderContext } from '../controllers/providerContext';
import { ProbeLedger } from '../../engine/modes/probe/probeLedger';
import { runProbeStateMachine } from '../../engine/modes/probe/probeStateMachine';
import { appendWorkLog } from '../../infra/storage/scratchpad';
import { isGitRepo } from '../../tools/tools';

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

  const postWithHistory = (raw: unknown) => {
    const msg = raw as Record<string, unknown>;
    if (msg?.type === 'info' && typeof msg.message === 'string') {
      ctx.sessionCtrl.uiMessages.push({ type: 'info', text: msg.message });
    } else if (msg?.type === 'error' && typeof msg.message === 'string') {
      ctx.sessionCtrl.uiMessages.push({ type: 'error', text: msg.message });
    }
    ctx.post(raw);
  };

  try {
    const fullGoal = extraContext ? `${text}\n\n${extraContext}` : text;
    const res = await runProbeStateMachine(
      {
        client: ctx.client,
        modelId,
        root,
        signal: ac.signal,
        post: postWithHistory,
        recordSnapshots: (snaps) => ctx.sessionCtrl.recordSnapshots(turnId, snaps, 'probe'),
      },
      fullGoal,
      resumeLedger
    );
    if (!res.handled) {
      ctx.sessionCtrl.uiMessages.pop();
      return false;
    }
    await Promise.all([refreshProjectPadFast(), refreshProjectIndexFast()]);
    void appendWorkLog({
      phase: 'PROBE',
      action: res.summary.slice(0, 130),
      detail: `Files: ${res.touchedFiles.join(', ') || 'none'} · Mode: probe`,
    });
    ctx.post({
      type: 'turnComplete',
      turnId,
      summary: res.summary,
      touchedFiles: res.touchedFiles,
      hasGitBranch: await isGitRepo(),
    });
    return true;
  } catch (err) {
    if (!(err instanceof Error && err.name === 'AbortError')) {
      const m = err instanceof Error ? err.message : String(err);
      postWithHistory({ type: 'error', message: `Probe state machine error: ${m}` });
    }
    return true;
  } finally {
    ctx.setAbortController(undefined);
    ctx.post({ type: 'generationEnd', turnId });
    await ctx.persistSession();
  }
}
