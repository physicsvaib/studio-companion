import { ToolCall } from '../../infra/llm/types';
import { runHarnessWorkflow } from '../../engine/modes/harness/harnessRunner';
import { executeWebTool } from '../../tools/webTools';
import { ProviderContext } from '../controllers/providerContext';
import { runWithAutoResume } from './harnessAutoResume';
import { createRunnerPostWithHistory } from './runnerHelpers';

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

  const { post: postWithHistory, flushStream } = createRunnerPostWithHistory(ctx, true);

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

  const host = {
    client: ctx.client,
    diffProvider: ctx.diffProvider,
    modelId,
    signal: ac.signal,
    onSnapshots: (snaps: Parameters<typeof ctx.sessionCtrl.recordSnapshots>[1]) => ctx.sessionCtrl.recordSnapshots(turnId, snaps, 'harness'),
    post: postWithHistory,
    requestApproval: (call: ToolCall) =>
      new Promise<boolean>((r) => {
        if (ac.signal.aborted) { r(false); return; }
        const onAbort = () => { ctx.pendingApprovals.delete(call.id); r(false); };
        ac.signal.addEventListener('abort', onAbort, { once: true });
        ctx.pendingApprovals.set(call.id, (ok) => { ac.signal.removeEventListener('abort', onAbort); r(ok); });
      }),
    requestGateApproval: async (title: string, question: string, preview: string) => {
      const ans = await askDoubt(title, `${question}\n\n${preview}`, ['Approve & Continue', 'Request Changes'], 'Optional feedback if requesting changes...');
      return { approved: !ans.skipped && ans.selected.some((s) => /approve/i.test(s)), feedback: ans.otherText || '', skipped: ans.skipped };
    },
    requestSegmentEscalation: async (title: string, question: string, options: string[]) => {
      const ans = await askDoubt(title, question, options, 'Other (type exact guidance or decision for this segment)...');
      if (ans.skipped || ans.selected.some((s) => /stop/i.test(s))) return { action: 'stop' as const, guidance: '' };
      if (ans.selected.some((s) => /skip/i.test(s))) return { action: 'skip' as const, guidance: '' };
      if (ans.selected.some((s) => /search online/i.test(s))) {
        const errLine = (question.split('Why it failed:')[1] || title).replace(/\s+/g, ' ').trim().slice(0, 140);
        postWithHistory({ type: 'info', message: `Searching online for fix: "${errLine}"...` });
        const web = await executeWebTool('web_search', { query: `${errLine} fix`, max_results: 4 });
        const extra = ans.otherText ? `\nUser note: ${ans.otherText}` : '';
        return { action: 'retry' as const, guidance: `${web?.output || 'No online results found.'}${extra}` };
      }
      const picked = [...ans.selected, ...(ans.otherText ? [ans.otherText] : [])].filter(Boolean);
      return { action: 'retry' as const, guidance: picked.join(' · ') };
    },
  };

  try {
    const finished = await runWithAutoResume({
      initialText: text,
      signal: ac.signal,
      execute: (inputText) => runHarnessWorkflow(host, inputText, extraContext),
      post: postWithHistory,
      askHuman: (title, question, options) => askDoubt(title, question, options, 'Optional note before retrying...'),
    });
    if (finished) void ctx.notifyUser('info', 'Studio Companion: Harness Mode run finished.', 'Open Chat', ctx.focusChatView);
  } catch (err) {
    if (!(err instanceof Error && err.name === 'AbortError')) {
      postWithHistory({ type: 'error', message: `Harness error: ${err instanceof Error ? err.message : String(err)}` });
    }
  } finally {
    flushStream();
    ctx.setAbortController(undefined);
    ctx.post({ type: 'generationEnd', turnId });
    ctx.emitContextUsage();
    await ctx.persistSession();
  }
}
