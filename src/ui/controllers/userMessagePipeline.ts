import { AgentMode, ChatContentPart, MethodologyMode, ToolCall, getMessageTextContent } from '../../infra/llm/types';
import { estimateTextTokens } from '../../engine/context/context';
import { estimateHistoryTokens } from '../../engine/context/compactor';
import { buildSystemPrompt } from '../../engine/loop/loop';
import { resolveTurnRoute } from '../../engine/routing/intentRouter';
import { clarifyIntentIfNeeded } from '../../engine/routing/intentClarifier';
import { resolvePersonaFromPrompt } from '../../personas/personas';
import { resolveSmartMentions } from '../../engine/context/smartMentions';
import { buildGroundingPack } from '../../engine/context/groundingPack';
import { refreshProjectPadFast } from '../../infra/storage/projectPad';
import { appendUserQuery } from '../../infra/storage/scratchpadLogs';
import { refreshProjectIndexFast } from '../../infra/storage/projectIndex';
import { tryHandleSlashCommand } from './slashCommands';
import { isContinueCommand } from '../../engine/modes/harness/harnessPad';
import { defaultCheckpointStore } from '../../infra/storage/stateStore';
import { defaultModeRegistry } from '../../engine/modes/modeRegistry';
import { ensureBuiltinModesRegistered, UiModeInput } from '../runners/registerModes';
import { buildRecentChatDigest, ensureProjectGuidance, resolveTargetFolderIfNeeded } from './turnSetup';
import { runNormalAgentTurn } from '../runners/agentTurnRunner';
import { ProviderContext, createExpressHost, createSlashHost } from './providerHosts';
import { logInfo } from '../../core/logging/logger';
import { resolveSkillsForPrompt } from '../../extensions/skillsLoader';
import { tryExpandPromptTemplate } from '../../extensions/promptsLoader';
import { withSpan } from '../../core/logging/tracer';
export interface UserMessagePipelineState {
  ctx: ProviderContext;
  guidancePromptedThisSession: boolean;
  onMarkGuidancePrompted: () => void;
  setPendingEscalation: (fn?: (d: { action: 'retry' | 'skip' | 'stop'; guidance?: string }) => void) => void;
}
export async function runUserMessagePipeline(
  state: UserMessagePipelineState,
  modelId: string,
  mode: AgentMode,
  methodology: MethodologyMode,
  text: string,
  attachment?: { filePath: string; languageId: string; startLine: number; endLine: number; text: string }
): Promise<void> {
  const { ctx } = state;
  if (!modelId) { ctx.post({ type: 'error', message: 'Select a model in LM Studio first.' }); return; }
  ctx.modelsCtrl.selectedModelId = modelId;
  ctx.setMode(mode);
  ctx.setMethodology(methodology);
  if (await tryHandleSlashCommand(createSlashHost(ctx), text)) return;
  text = (await tryExpandPromptTemplate(text)).expanded; void appendUserQuery('PROMPT', text, mode);
  return withSpan('turn', { mode, model: modelId }, async (turnSpan) => {
  const isSlashContinue = /^\/continue(?:\s+|$)/i.test(text.trim());
  const continueRequested = isSlashContinue || isContinueCommand(text);
  const continueNote = isSlashContinue ? text.trim().slice('/continue'.length).trim() : '';
  ctx.post({ type: 'agentStatus', status: 'Routing & preprocessing...', phase: 'PREPROCESS' });
  await ctx.modelsCtrl.reloadConfig();
  const hasAttachments = Boolean(attachment) || ctx.attachments.manualFiles.length > 0 || ctx.attachments.attachedImages.length > 0;
  const { persona: activePersona, cleanedText } = await resolvePersonaFromPrompt(text, ctx.getStickyPersonaId());
  const baseModelId = activePersona?.model && ctx.modelsCtrl.models.some((m) => m.id === activePersona.model) ? activePersona.model : modelId;
  const route = await withSpan('pipeline.route', { model: baseModelId }, () => resolveTurnRoute({
    client: ctx.client, rawText: text, hasAttachments, turnModelId: baseModelId,
    routing: ctx.modelsCtrl.contextConfig.routing, fastModel: ctx.modelsCtrl.contextConfig.fast_model,
    availableModels: ctx.modelsCtrl.models, llmRouterTimeoutMs: ctx.modelsCtrl.contextConfig.llm_router_timeout_ms,
  }));
  const preprocess = route.preprocess;
  const turnModelId = activePersona?.model ? baseModelId : route.targetModelId;
  if (mode !== 'express' || preprocess.intent !== 'task') ctx.setAwaitingExpressPlanConfirm(false);
  turnSpan.setAttribute('intent', preprocess.intent); turnSpan.setAttribute('tier', route.tier); turnSpan.setAttribute('model', turnModelId); turnSpan.setAttribute('effort', route.reasoningEffort);
  logInfo('Pipeline', `mode=${mode} intent=${preprocess.intent} tier=${route.tier} model=${turnModelId} effort=${route.reasoningEffort} continue=${continueRequested}`); let effectivePrompt = activePersona ? cleanedText : text;
  ensureBuiltinModesRegistered();
  const buildModeInput = (attachedContext = ''): UiModeInput => ({
    mode, intent: preprocess.intent, skipExpressPlanner: preprocess.skipExpressPlanner, continueRequested,
    ctx, modelId, turnModelId, rawText: text, effectivePrompt, attachedContext, activePersona, continueNote,
  });
  if (continueRequested && mode !== 'readonly') {
    const cp = await defaultCheckpointStore.getActiveCheckpoint();
    if (cp && await defaultModeRegistry.dispatchResume(cp.kind, { ...buildModeInput(), checkpoint: cp.checkpoint })) return;
    if (ctx.sessionCtrl.history.length === 0) {
      ctx.post({ type: 'info', message: 'Nothing to continue — no active harness, pipeline, or prior session history found.' });
      return;
    }
    effectivePrompt = `Resume from where the previous run stopped, crashed, or failed. Inspect the last tool output, error, or unfinished step in history, resolve any blocker, and complete the remaining work without repeating finished steps.${continueNote ? ` Additional user direction: ${continueNote}` : ''}`;
  }
  if (preprocess.intent === 'task') {
    await ensureProjectGuidance({ client: ctx.client, modelId: turnModelId, mode, alreadyPrompted: state.guidancePromptedThisSession, onMarkPrompted: state.onMarkGuidancePrompted, post: ctx.post });
  }
  let attachedContext = '';
  if (preprocess.intent !== 'conversational' && continueRequested) {
    attachedContext = await withSpan('pipeline.grounding', { intent: preprocess.intent, continue: true }, () => buildGroundingPack(text, preprocess.intent));
  } else if (preprocess.intent !== 'conversational') {
    ctx.attachments.syncActiveFile();
    const blocks = ctx.attachments.buildContextBlocks(attachment);
    if (!preprocess.skipTargetFolderPrompt) {
      const folder = await resolveTargetFolderIfNeeded({ userText: text, mode, hasManualFiles: ctx.attachments.manualFiles.length > 0 });
      if (folder && folder !== '.') blocks.unshift(`Target Folder Selected by User: ${folder}`);
    }
    blocks.push(...(await resolveSmartMentions(text)));
    const skillCtx = await resolveSkillsForPrompt(text);
    if (skillCtx) blocks.push(skillCtx);
    const grounding = preprocess.useTools ? await withSpan('pipeline.grounding', { intent: preprocess.intent, continue: false }, () => buildGroundingPack(text, preprocess.intent)) : '';
    if (grounding) blocks.push(grounding);
    const chatDigest = (mode === 'harness' || mode === 'express' || mode === 'auto' || mode === 'probe' || mode.startsWith('pipeline:')) ? buildRecentChatDigest(ctx.sessionCtrl.history) : '';
    if (chatDigest) blocks.push(chatDigest);
    attachedContext = blocks.join('\n\n');
  }
  if (preprocess.intent === 'task' && !continueRequested && mode !== 'readonly') {
    const clarifyAc = new AbortController(); ctx.setAbortController(clarifyAc);
    try {
      effectivePrompt = await clarifyIntentIfNeeded({ client: ctx.client, modelId: turnModelId, rawText: effectivePrompt, attachedContext, signal: clarifyAc.signal, post: ctx.post, notifyUser: (l, m, lbl) => ctx.notifyUser(l, m, lbl, ctx.focusChatView), awaitDoubtAnswer: (sig) => new Promise((res, rej) => { const onAbort = () => { ctx.setPendingDoubt(undefined); rej(Object.assign(new Error('Aborted'), { name: 'AbortError' })); }; if (sig.aborted) return onAbort(); sig.addEventListener('abort', onAbort, { once: true }); ctx.setPendingDoubt((a) => { sig.removeEventListener('abort', onAbort); res(a); }); }) });
    } catch (e) { if (e instanceof Error && e.name === 'AbortError') { ctx.setAbortController(undefined); return; } }
    ctx.setAbortController(undefined);
  }
  if (await defaultModeRegistry.dispatch(buildModeInput(attachedContext))) return;
  const threshold = ctx.modelsCtrl.contextConfig.auto_compact_threshold;
  const maxTokens = ctx.modelsCtrl.getActiveContextLength();
  const sysTokens = estimateTextTokens(getMessageTextContent(buildSystemPrompt(mode).content));
  const currentUsed = Math.max(ctx.sessionCtrl.lastPromptTokens ?? 0, sysTokens + estimateHistoryTokens(ctx.sessionCtrl.history) + estimateTextTokens(attachedContext));
  if (maxTokens && currentUsed >= maxTokens * threshold && ctx.sessionCtrl.history.length >= 2) await ctx.runCompaction();
  const turnId = `turn_${Date.now()}`;
  ctx.sessionCtrl.markCheckpoint(turnId);
  ctx.sessionCtrl.uiMessages.push({ type: 'user', text });
  ctx.steeringQueue.length = 0;
  const abortController = new AbortController();
  ctx.setAbortController(abortController);
  const effectiveMode: AgentMode = preprocess.readOnlyTools && mode !== 'readonly' ? 'readonly' : mode;
  ctx.post({ type: 'generationStart', turnId, phase: continueRequested ? 'RESUME' : preprocess.intent === 'conversational' ? 'CHAT' : effectiveMode.toUpperCase() }); ctx.post({ type: 'agentStatus', status: `${route.tier === 'chat_no_think' ? 'Fast chat (no-think)' : `Effort: ${route.reasoningEffort}`} · ${turnModelId}`, phase: 'PREPROCESS' });
  let discoveryContext = '';
  if (!continueRequested && !preprocess.skipMethodologyDiscovery && effectiveMode !== 'readonly' && methodology !== 'standard') {
    try {
      discoveryContext = await createExpressHost(ctx).runInteractiveDiscoveryIfNeeded(modelId, text, attachedContext, abortController.signal);
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') { ctx.setAbortController(undefined); ctx.post({ type: 'generationEnd', turnId }); return; }
    }
  }
  const combined = [attachedContext, discoveryContext].filter(Boolean).join('\n\n');
  const userText = combined ? `${effectivePrompt}\n\n${combined}` : effectivePrompt;
  const turnImages = [...ctx.attachments.attachedImages];
  if (turnImages.length > 0) {
    const parts: ChatContentPart[] = [{ type: 'text', text: userText }, ...turnImages.map((img) => ({ type: 'image_url' as const, image_url: { url: img.dataUrl } }))];
    ctx.sessionCtrl.history.push({ role: 'user', content: parts });
    ctx.attachments.attachedImages = [];
    ctx.attachments.emitAttachments();
  } else {
    ctx.sessionCtrl.history.push({ role: 'user', content: userText });
  }
  ctx.emitContextUsage();
  try {
    ctx.sessionCtrl.history = await runNormalAgentTurn({
      host: {
        client: ctx.client, diffProvider: ctx.diffProvider,
        uiMessages: ctx.sessionCtrl.uiMessages, history: ctx.sessionCtrl.history,
        get lastPromptTokens() { return ctx.sessionCtrl.lastPromptTokens; },
        set lastPromptTokens(v: number | null) { ctx.sessionCtrl.lastPromptTokens = v; },
        currentMethodology: methodology,
        recordSnapshots: (tId, snaps) => ctx.sessionCtrl.recordSnapshots(tId, snaps, mode),
        requestApproval: (call: ToolCall) => new Promise<boolean>((r) => {
          if (abortController.signal.aborted) { r(false); return; }
          const onAbort = () => { ctx.pendingApprovals.delete(call.id); r(false); };
          abortController.signal.addEventListener('abort', onAbort, { once: true });
          ctx.pendingApprovals.set(call.id, (ok) => { abortController.signal.removeEventListener('abort', onAbort); r(ok); });
        }),
        requestEscalation: (info) => new Promise((r) => { state.setPendingEscalation(r); ctx.post({ type: 'expressEscalation', ...info }); }),
        consumeSteeringMessages: () => ctx.steeringQueue.splice(0, ctx.steeringQueue.length),
        registerSteerInterrupt: (fn) => ctx.setSteerInterrupt?.(fn),
        emitContextUsage: ctx.emitContextUsage, post: ctx.post,
        notifyUser: ctx.notifyUser, focusChatView: ctx.focusChatView,
        onCompactNeeded: () => ctx.runCompaction(),
        maxTokens, autoCompactThreshold: threshold,
      },
      turnId, rawText: text, turnModelId, effectiveMode, activePersona, preprocess,
      reasoningEffort: route.reasoningEffort, reasoningControl: route.reasoningControl, signal: abortController.signal,
    });
    if (effectiveMode !== 'readonly') await Promise.all([refreshProjectPadFast(), refreshProjectIndexFast()]);
  } finally {
    ctx.setAbortController(undefined);
    ctx.setSteerInterrupt?.(undefined);
    ctx.steeringQueue.length = 0;
    ctx.post({ type: 'generationEnd', turnId });
    ctx.emitContextUsage();
    await ctx.persistSession();
    logInfo('Pipeline', `Turn finished turnId=${turnId}`);
  }
  });
}
