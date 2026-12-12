import { ToolCall } from '../lmstudio/types';
import { runHarnessWorkflow } from '../agent/harnessRunner';
import { ProviderContext } from './providerContext';

export async function runHarnessTurn(
  ctx: ProviderContext,
  modelId: string,
  text: string
): Promise<void> {
  const turnId = `harness_${Date.now()}`;
  ctx.sessionCtrl.uiMessages.push({ type: 'user', text });
  const ac = new AbortController();
  ctx.setAbortController(ac);
  ctx.post({ type: 'generationStart', turnId, phase: 'HARNESS' });

  try {
    await runHarnessWorkflow(
      {
        client: ctx.client,
        diffProvider: ctx.diffProvider,
        modelId,
        signal: ac.signal,
        post: ctx.post,
        requestApproval: (call: ToolCall) =>
          new Promise<boolean>((r) => ctx.pendingApprovals.set(call.id, r)),
        requestGateApproval: (title, question, preview) =>
          new Promise((resolve, reject) => {
            const onAbort = () => {
              ctx.setPendingDoubt(undefined);
              const e = new Error('Aborted');
              e.name = 'AbortError';
              reject(e);
            };
            if (ac.signal.aborted) { onAbort(); return; }
            ac.signal.addEventListener('abort', onAbort, { once: true });
            ctx.setPendingDoubt((ans) => {
              ac.signal.removeEventListener('abort', onAbort);
              const approved = !ans.skipped && ans.selected.some((s) => /approve/i.test(s));
              resolve({ approved, feedback: ans.otherText || '' });
            });
            void ctx.notifyUser('info', `Studio Companion: ${title}`, 'Open Chat', ctx.focusChatView);
            ctx.post({
              type: 'interactiveDoubt',
              doubt: {
                title,
                question: `${question}\n\n${preview}`,
                options: ['Approve & Continue', 'Request Changes'],
                assumptions: [],
                placeholder: 'Optional feedback if requesting changes...',
              },
            });
          }),
      },
      text
    );
    void ctx.notifyUser('info', 'Studio Companion: Harness Mode run finished.', 'Open Chat', ctx.focusChatView);
  } catch (err) {
    if (!(err instanceof Error && err.name === 'AbortError')) {
      ctx.post({ type: 'error', message: `Harness error: ${err instanceof Error ? err.message : String(err)}` });
    }
  } finally {
    ctx.setAbortController(undefined);
    ctx.post({ type: 'generationEnd', turnId });
    ctx.emitContextUsage();
    await ctx.persistSession();
  }
}
