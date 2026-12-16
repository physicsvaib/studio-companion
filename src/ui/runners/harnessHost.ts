import { ToolCall } from '../../infra/llm/types';
import { runHarnessWorkflow } from '../../engine/modes/harness/harnessRunner';
import { ProviderContext } from '../controllers/providerContext';

export async function runHarnessTurn(
  ctx: ProviderContext,
  modelId: string,
  text: string,
  extraContext = ''
): Promise<void> {
  const turnId = `harness_${Date.now()}`;
  ctx.sessionCtrl.uiMessages.push({ type: 'user', text });
  const ac = new AbortController();
  ctx.setAbortController(ac);
  ctx.post({ type: 'generationStart', turnId, phase: 'HARNESS' });

  let streamBuf = '';
  const postWithHistory = (raw: unknown) => {
    const msg = raw as Record<string, unknown>;
    if (msg?.type === 'streamToken' && typeof msg.delta === 'string') {
      streamBuf += msg.delta;
    } else if (msg?.type === 'assistantTurnEnd') {
      if (streamBuf.trim()) ctx.sessionCtrl.uiMessages.push({ type: 'assistant', text: streamBuf });
      streamBuf = '';
    } else if (msg?.type === 'info' && typeof msg.message === 'string') {
      ctx.sessionCtrl.uiMessages.push({ type: 'info', text: msg.message });
    } else if (msg?.type === 'error' && typeof msg.message === 'string') {
      ctx.sessionCtrl.uiMessages.push({ type: 'error', text: msg.message });
    }
    ctx.post(raw);
  };

  const askDoubt = (title: string, question: string, options: string[], placeholder: string) =>
    new Promise<{ skipped: boolean; selected: string[]; otherText: string }>((resolve, reject) => {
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
        resolve(ans);
      });
      void ctx.notifyUser('info', `Studio Companion: ${title}`, 'Open Chat', ctx.focusChatView);
      ctx.post({ type: 'interactiveDoubt', doubt: { title, question, options, assumptions: [], placeholder } });
    });

  try {
    await runHarnessWorkflow(
      {
        client: ctx.client,
        diffProvider: ctx.diffProvider,
        modelId,
        signal: ac.signal,
        onSnapshots: (snaps) => ctx.sessionCtrl.recordSnapshots(turnId, snaps, 'harness'),
        post: postWithHistory,
        requestApproval: (call: ToolCall) =>
          new Promise<boolean>((r) => {
            if (ac.signal.aborted) { r(false); return; }
            const onAbort = () => { ctx.pendingApprovals.delete(call.id); r(false); };
            ac.signal.addEventListener('abort', onAbort, { once: true });
            ctx.pendingApprovals.set(call.id, (ok) => { ac.signal.removeEventListener('abort', onAbort); r(ok); });
          }),
        requestGateApproval: async (title, question, preview) => {
          const ans = await askDoubt(title, `${question}\n\n${preview}`, ['Approve & Continue', 'Request Changes'], 'Optional feedback if requesting changes...');
          return { approved: !ans.skipped && ans.selected.some((s) => /approve/i.test(s)), feedback: ans.otherText || '' };
        },
        requestSegmentEscalation: async (title, question, options) => {
          const ans = await askDoubt(title, question, options, 'Other (type exact guidance or decision for this segment)...');
          if (ans.skipped || ans.selected.some((s) => /stop/i.test(s))) return { action: 'stop', guidance: '' };
          if (ans.selected.some((s) => /skip/i.test(s))) return { action: 'skip', guidance: '' };
          const picked = [...ans.selected, ...(ans.otherText ? [ans.otherText] : [])].filter(Boolean);
          return { action: 'retry', guidance: picked.join(' · ') };
        },
      },
      text,
      extraContext
    );
    void ctx.notifyUser('info', 'Studio Companion: Harness Mode run finished.', 'Open Chat', ctx.focusChatView);
  } catch (err) {
    if (!(err instanceof Error && err.name === 'AbortError')) {
      const errMsg = `Harness error: ${err instanceof Error ? err.message : String(err)}`;
      ctx.sessionCtrl.uiMessages.push({ type: 'error', text: errMsg });
      ctx.post({ type: 'error', message: errMsg });
    }
  } finally {
    if (streamBuf.trim()) ctx.sessionCtrl.uiMessages.push({ type: 'assistant', text: streamBuf });
    ctx.setAbortController(undefined);
    ctx.post({ type: 'generationEnd', turnId });
    ctx.emitContextUsage();
    await ctx.persistSession();
  }
}
