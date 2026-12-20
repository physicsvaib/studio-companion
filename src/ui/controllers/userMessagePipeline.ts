import { AgentMode, MethodologyMode } from '../../infra/llm/types';
import { resolveTurnRoute } from '../../engine/routing/intentRouter';
import { clarifyIntentIfNeeded } from '../../engine/routing/intentClarifier';
import { decomposeOrClarify } from '../../engine/routing/taskDecomposer';
import { resolvePersonaFromPrompt } from '../../personas/personas';
import { buildGroundingPack } from '../../engine/context/groundingPack';
import { refreshProjectPadFast } from '../../infra/storage/projectPad';
import { appendUserQuery } from '../../infra/storage/scratchpadLogs';
import { refreshProjectIndexFast } from '../../infra/storage/projectIndex';
import { tryHandleSlashCommand } from './slashCommands';
import { isContinueCommand } from '../../engine/modes/harness/harnessPad';
import { defaultCheckpointStore } from '../../infra/storage/stateStore';
import { defaultModeRegistry } from '../../engine/modes/modeRegistry';
import { ensureBuiltinModesRegistered, UiModeInput } from '../runners/registerModes';
import { buildRecentChatDigest, ensureProjectGuidance } from './turnSetup';
import { runNormalAgentTurn } from '../runners/agentTurnRunner';
import { ProviderContext, createSlashHost } from './providerHosts';
import { logInfo } from '../../core/logging/logger';
import { tryExpandPromptTemplate } from '../../extensions/promptsLoader';
import { withSpan } from '../../core/logging/tracer';
import { assembleTurnContextBlocks, compactHistoryIfNearLimit, createDoubtWaiter, emitTurnLoadingPulse, runMethodologyDiscovery } from './turnContextBuilder';
import { appendUserTurnToHistory, createAgentTurnHost } from './agentTurnHostFactory';
import { clearOlderIntentIfDeviated } from './deviationGuard';
export interface UserMessagePipelineState {
  ctx: ProviderContext; guidancePromptedThisSession: boolean;
  onMarkGuidancePrompted: () => void;
  setPendingEscalation: (fn?: (d: { action: 'retry' | 'skip' | 'stop'; guidance?: string }) => void) => void;
}
export async function runUserMessagePipeline(
  state: UserMessagePipelineState, modelId: string, mode: AgentMode, methodology: MethodologyMode,
  text: string, attachment?: { filePath: string; languageId: string; startLine: number; endLine: number; text: string }
): Promise<void> {
  const { ctx } = state;
  if (!modelId) { ctx.post({ type: 'error', message: 'Select a model in LM Studio first.' }); return; }
  ctx.modelsCtrl.selectedModelId = modelId; ctx.setMode(mode); ctx.setMethodology(methodology);
  if (await tryHandleSlashCommand(createSlashHost(ctx), text)) return;
  text = (await tryExpandPromptTemplate(text)).expanded;
  void appendUserQuery('PROMPT', text, mode);
  return withSpan('turn', { mode, model: modelId }, async (turnSpan) => {
    const isSlashContinue = /^\/continue(?:\s+|$)/i.test(text.trim());
    const continueRequested = isSlashContinue || isContinueCommand(text);
    const continueNote = isSlashContinue ? text.trim().slice('/continue'.length).trim() : '';
    ctx.post({ type: 'agentStatus', status: 'Routing & preprocessing...', phase: 'PREPROCESS' });
    await ctx.modelsCtrl.reloadConfig();
    const hasAttachments = Boolean(attachment) || ctx.attachments.manualFiles.length > 0 || ctx.attachments.attachedImages.length > 0;
    const { persona: activePersona, cleanedText } = await resolvePersonaFromPrompt(text, ctx.getStickyPersonaId());
    const baseModelId = activePersona?.model && ctx.modelsCtrl.models.some((m) => m.id === activePersona.model) ? activePersona.model : modelId;
    const route = await withSpan('pipeline.route', { model: baseModelId }, () => resolveTurnRoute({ client: ctx.client, rawText: text, hasAttachments, turnModelId: baseModelId, routing: ctx.modelsCtrl.contextConfig.routing, fastModel: ctx.modelsCtrl.contextConfig.fast_model, availableModels: ctx.modelsCtrl.models, llmRouterTimeoutMs: ctx.modelsCtrl.contextConfig.llm_router_timeout_ms }));
    const preprocess = route.preprocess;
    const turnModelId = activePersona?.model ? baseModelId : route.targetModelId;
    if (mode !== 'express' || preprocess.intent !== 'task') ctx.setAwaitingExpressPlanConfirm(false); const deviationNote = !continueRequested ? await clearOlderIntentIfDeviated(ctx, turnModelId, text) : '';
    turnSpan.setAttribute('intent', preprocess.intent); turnSpan.setAttribute('tier', route.tier); turnSpan.setAttribute('model', turnModelId); turnSpan.setAttribute('effort', route.reasoningEffort);
    logInfo('Pipeline', `mode=${mode} intent=${preprocess.intent} tier=${route.tier} model=${turnModelId} effort=${route.reasoningEffort} expand=${Boolean(preprocess.needsExpansion)} continue=${continueRequested}`);
    let effectivePrompt = activePersona ? cleanedText : text;
    ensureBuiltinModesRegistered();
    const buildModeInput = (attachedContext = ''): UiModeInput => ({ mode, intent: preprocess.intent, skipExpressPlanner: preprocess.skipExpressPlanner, continueRequested, ctx, modelId, turnModelId, rawText: text, effectivePrompt, attachedContext, activePersona, continueNote });
    if (continueRequested && mode !== 'readonly') {
      const cp = await defaultCheckpointStore.getActiveCheckpoint();
      if (cp && await defaultModeRegistry.dispatchResume(cp.kind, { ...buildModeInput(), checkpoint: cp.checkpoint })) return;
      if (ctx.sessionCtrl.history.length === 0) { ctx.post({ type: 'info', message: 'Nothing to continue — no active harness, pipeline, or prior session history found.' }); return; }
      effectivePrompt = `Resume from where the previous run stopped, crashed, or failed. Inspect the last tool output, error, or unfinished step in history, resolve any blocker, and complete the remaining work without repeating finished steps.${continueNote ? ` Additional user direction: ${continueNote}` : ''}`;
    }
    if (preprocess.intent === 'task') await ensureProjectGuidance({ client: ctx.client, modelId: turnModelId, mode, alreadyPrompted: state.guidancePromptedThisSession, onMarkPrompted: state.onMarkGuidancePrompted, post: ctx.post });
    let attachedContext = '';
    if (preprocess.intent !== 'conversational' && continueRequested) {
      attachedContext = await withSpan('pipeline.grounding', { intent: preprocess.intent, continue: true }, () => buildGroundingPack(text, preprocess.intent));
    } else if (preprocess.intent !== 'conversational') {
      const grounding = preprocess.useTools ? await withSpan('pipeline.grounding', { intent: preprocess.intent, continue: false }, () => buildGroundingPack(text, preprocess.intent)) : '';
      const chatDigest = (mode === 'harness' || mode === 'express' || mode === 'auto' || mode === 'probe' || mode.startsWith('pipeline:')) ? buildRecentChatDigest(ctx.sessionCtrl.history) : '';
      attachedContext = await assembleTurnContextBlocks({ ctx, text, mode, skipTargetFolderPrompt: Boolean(preprocess.skipTargetFolderPrompt), attachment, grounding, chatDigest });
    }
    if ((preprocess.intent === 'task' || preprocess.needsExpansion) && !continueRequested) {
      const clarifyAc = new AbortController(); ctx.setAbortController(clarifyAc);
      try {
        const io = { client: ctx.client, modelId: turnModelId, rawText: effectivePrompt, attachedContext, signal: clarifyAc.signal, post: ctx.post, notifyUser: (l: 'info' | 'warn', m: string, lbl?: string) => ctx.notifyUser(l, m, lbl, ctx.focusChatView), awaitDoubtAnswer: createDoubtWaiter(ctx) };
        if (preprocess.needsExpansion) { const exp = await decomposeOrClarify({ ...io, autonomous: mode === 'harness' || mode === 'auto' }); effectivePrompt = exp.prompt; if (exp.cancelled) { ctx.setAbortController(undefined); return; } }
        else if (mode !== 'readonly') effectivePrompt = await clarifyIntentIfNeeded(io);
      } catch (e) { if (e instanceof Error && e.name === 'AbortError') { ctx.setAbortController(undefined); return; } }
      ctx.setAbortController(undefined);
    }
    if (await defaultModeRegistry.dispatch(buildModeInput(attachedContext))) return;
    await compactHistoryIfNearLimit(ctx, mode, attachedContext);
    const turnId = `turn_${Date.now()}`; ctx.sessionCtrl.markCheckpoint(turnId); ctx.sessionCtrl.uiMessages.push({ type: 'user', text });
    const abortController = new AbortController(); ctx.setAbortController(abortController);
    ctx.post({ type: 'generationStart', turnId, phase: continueRequested ? 'RESUME' : preprocess.intent === 'conversational' ? 'CHAT' : mode.toUpperCase() });
    emitTurnLoadingPulse(ctx, turnModelId, text, mode, methodology);
    ctx.post({ type: 'agentStatus', status: `${route.tier === 'chat_no_think' ? 'Fast chat (no-think)' : `Effort: ${route.reasoningEffort}`} · ${turnModelId}`, phase: 'PREPROCESS' });
    const discovery = await runMethodologyDiscovery({ ctx, modelId, text, attachedContext, effectiveMode: mode, methodology, continueRequested, skipMethodologyDiscovery: preprocess.skipMethodologyDiscovery, turnId, signal: abortController.signal });
    if (discovery.aborted) return;
    appendUserTurnToHistory(ctx, [deviationNote, effectivePrompt, attachedContext, discovery.context].filter(Boolean).join('\n\n'));
    ctx.emitContextUsage();
    try {
      ctx.sessionCtrl.history = await runNormalAgentTurn({ host: createAgentTurnHost({ ctx, mode, methodology, abortController, setPendingEscalation: state.setPendingEscalation }), turnId, rawText: text, turnModelId, effectiveMode: mode, activePersona, preprocess, reasoningEffort: route.reasoningEffort, reasoningControl: route.reasoningControl, signal: abortController.signal });
      if (mode !== 'readonly') await Promise.all([refreshProjectPadFast(), refreshProjectIndexFast()]);
    } finally {
      ctx.setAbortController(undefined); ctx.setSteerInterrupt?.(undefined); ctx.steeringQueue.length = 0;
      ctx.post({ type: 'generationEnd', turnId }); ctx.emitContextUsage(); await ctx.persistSession(); logInfo('Pipeline', `Turn finished turnId=${turnId}`);
    }
  });
}
