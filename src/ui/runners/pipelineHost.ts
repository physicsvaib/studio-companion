import { ToolCall } from '../../infra/llm/types';
import { getPipelineById } from '../../pipelines/pipelines';
import { runCustomPipeline } from '../../pipelines/pipelineRunner';
import { ProviderContext } from '../controllers/providerContext';

export async function runPipelineTurn(
  ctx: ProviderContext,
  modelId: string,
  pipelineId: string,
  text: string,
  extraContext = ''
): Promise<void> {
  const pipeline = await getPipelineById(pipelineId);
  if (!pipeline) {
    ctx.post({ type: 'error', message: `Pipeline "${pipelineId}" not found in .studio_companion/config/pipelines/.` });
    return;
  }
  const turnId = `pipeline_${Date.now()}`;
  ctx.sessionCtrl.uiMessages.push({ type: 'user', text });
  const ac = new AbortController();
  ctx.setAbortController(ac);
  ctx.post({ type: 'generationStart', turnId, phase: 'PIPELINE' });

  try {
    const fastId = ctx.modelsCtrl.contextConfig.fast_model?.trim();
    const fastModelId = fastId && ctx.modelsCtrl.models.some((m) => m.id === fastId) ? fastId : undefined;
    const fullPrompt = extraContext ? `${text}\n\n${extraContext}` : text;
    await runCustomPipeline(
      {
        client: ctx.client,
        diffProvider: ctx.diffProvider,
        modelId,
        fastModelId,
        signal: ac.signal,
        post: ctx.post,
        requestApproval: (call: ToolCall) =>
          new Promise<boolean>((r) => {
            if (ac.signal.aborted) { r(false); return; }
            const onAbort = () => { ctx.pendingApprovals.delete(call.id); r(false); };
            ac.signal.addEventListener('abort', onAbort, { once: true });
            ctx.pendingApprovals.set(call.id, (ok) => { ac.signal.removeEventListener('abort', onAbort); r(ok); });
          }),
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
      pipeline,
      fullPrompt
    );
    void ctx.notifyUser('info', `Studio Companion: Pipeline "${pipeline.name}" finished.`, 'Open Chat', ctx.focusChatView);
  } catch (err) {
    if (!(err instanceof Error && err.name === 'AbortError')) {
      ctx.post({ type: 'error', message: `Pipeline error: ${err instanceof Error ? err.message : String(err)}` });
    }
  } finally {
    ctx.setAbortController(undefined);
    ctx.post({ type: 'generationEnd', turnId });
    ctx.emitContextUsage();
    await ctx.persistSession();
  }
}
