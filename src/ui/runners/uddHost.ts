import { speakPeerText } from '../controllers/ttsController';
import { getRuntimeHost } from '../../core/host/runtimeHost';
import { runUddStateMachine, UddAskAnswer } from '../../engine/modes/udd/uddStateMachine';
import { executeWebTool } from '../../tools/webTools';
import { ProviderContext } from '../controllers/providerContext';
import { createRunnerPostWithHistory } from './runnerHelpers';

export async function runUddTurn(
  ctx: ProviderContext,
  modelId: string,
  text: string
): Promise<boolean> {
  const root = getRuntimeHost().getWorkspaceRoot();
  if (!root) return false;

  const turnId = `udd_${Date.now()}`;
  const ac = new AbortController();
  ctx.setAbortController(ac);
  ctx.post({ type: 'generationStart', turnId, phase: 'EXPLORE' });

  const base = createRunnerPostWithHistory(ctx); const post = (m: unknown) => { base.post(m); const rec = m as Record<string, unknown>; if (rec?.type === 'info' && typeof rec.message === 'string') speakPeerText(rec.message, ctx.post); };

  const askDoubt = (title: string, question: string, options: string[], placeholder: string) =>
    new Promise<UddAskAnswer>((resolve, reject) => {
      const onAbort = () => {
        ctx.setPendingDoubt(undefined);
        const e = new Error('Aborted');
        e.name = 'AbortError';
        reject(e);
      };
      if (ac.signal.aborted) return onAbort();
      ac.signal.addEventListener('abort', onAbort, { once: true });
      ctx.setPendingDoubt((ans) => {
        ac.signal.removeEventListener('abort', onAbort);
        resolve(ans);
      });
      ctx.post({ type: 'interactiveDoubt', doubt: { title, question, options, assumptions: [], placeholder, multiSelect: false } });
    });

  const searchWeb = async (query: string): Promise<string> => {
    try {
      const res = await executeWebTool('web_search', { query, max_results: 4 });
      return res?.output || `Search manually for: ${query}`;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return `Web search unavailable (${msg}). Try searching for: ${query}`;
    }
  };

  try {
    const result = await runUddStateMachine(
      { client: ctx.client, modelId, root, signal: ac.signal, post, askDoubt, searchWeb },
      text
    );
    return result.handled;
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') return true;
    const msg = err instanceof Error ? err.message : String(err);
    post({ type: 'info', message: `Peer Programming exploration skipped (${msg}). Moving into normal Lead Architect chat.` });
    return false;
  } finally {
    ctx.setAbortController(undefined);
    ctx.post({ type: 'generationEnd', turnId });
    await ctx.persistSession();
  }
}
