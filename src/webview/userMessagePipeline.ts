import { AgentMode, ChatContentPart, MethodologyMode, ToolCall, getMessageTextContent } from '../lmstudio/types';
import { estimateTextTokens } from '../agent/context';
import { estimateHistoryTokens } from '../agent/compactor';
import { buildSystemPrompt } from '../agent/loop';
import { classifyUserIntent } from '../agent/preprocess';
import { resolvePersonaFromPrompt } from '../agent/personas';
import { resolveSmartMentions } from '../agent/smartMentions';
import { tryHandleSlashCommand } from './slashCommands';
import { startOrRefineExpressPlan } from './expressRunner';
import { runHarnessTurn } from './harnessHost';
import { ensureProjectGuidance, resolveTargetFolderIfNeeded } from './turnSetup';
import { runNormalAgentTurn } from './agentTurnRunner';
import { ProviderContext, createExpressHost, createSlashHost } from './providerHosts';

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
  if (!modelId) {
    ctx.post({ type: 'error', message: 'Select a model in LM Studio first.' });
    return;
  }
  ctx.modelsCtrl.selectedModelId = modelId;
  ctx.setMode(mode);
  ctx.setMethodology(methodology);

  if (await tryHandleSlashCommand(createSlashHost(ctx), text)) return;

  ctx.post({ type: 'agentStatus', status: 'Preprocessing... good things are in work', phase: 'PREPROCESS' });
  const hasAttachments = Boolean(attachment) || ctx.attachments.manualFiles.length > 0 || ctx.attachments.attachedImages.length > 0;
  const preprocess = classifyUserIntent(text, hasAttachments);

  if (preprocess.intent === 'task') {
    await ensureProjectGuidance({
      client: ctx.client,
      modelId,
      mode,
      alreadyPrompted: state.guidancePromptedThisSession,
      onMarkPrompted: state.onMarkGuidancePrompted,
      post: ctx.post,
    });
  }

  const { persona: activePersona, cleanedText } = await resolvePersonaFromPrompt(text, ctx.getStickyPersonaId());
  const turnModelId = activePersona?.model && ctx.modelsCtrl.models.some((m) => m.id === activePersona.model) ? activePersona.model : modelId;
  const effectivePrompt = activePersona ? cleanedText : text;

  let attachedContext = '';
  if (preprocess.intent !== 'conversational') {
    ctx.attachments.syncActiveFile();
    const blocks = ctx.attachments.buildContextBlocks(attachment);
    if (!preprocess.skipTargetFolderPrompt) {
      const folder = await resolveTargetFolderIfNeeded({ userText: text, mode, hasManualFiles: ctx.attachments.manualFiles.length > 0 });
      if (folder && folder !== '.') blocks.unshift(`Target Folder Selected by User: ${folder}`);
    }
    const mentionBlocks = await resolveSmartMentions(text);
    blocks.push(...mentionBlocks);
    attachedContext = blocks.join('\n\n');
  }

  if (mode === 'harness' && !preprocess.skipExpressPlanner) {
    await runHarnessTurn(ctx, turnModelId, attachedContext ? `${effectivePrompt}\n\n${attachedContext}` : effectivePrompt);
    return;
  }

  if (mode === 'express' && !preprocess.skipExpressPlanner) {
    await startOrRefineExpressPlan(createExpressHost(ctx), modelId, turnModelId, text, effectivePrompt, attachedContext, activePersona);
    return;
  }

  await ctx.modelsCtrl.reloadConfig();
  const threshold = ctx.modelsCtrl.contextConfig.auto_compact_threshold;
  const maxTokens = ctx.modelsCtrl.getActiveContextLength();
  const sysTokens = estimateTextTokens(getMessageTextContent(buildSystemPrompt(mode).content));
  const currentUsed = Math.max(ctx.sessionCtrl.lastPromptTokens ?? 0, sysTokens + estimateHistoryTokens(ctx.sessionCtrl.history) + estimateTextTokens(attachedContext));
  if (maxTokens && currentUsed >= maxTokens * threshold && ctx.sessionCtrl.history.length >= 2) {
    await ctx.runCompaction();
  }

  const turnId = `turn_${Date.now()}`;
  ctx.sessionCtrl.markCheckpoint(turnId);
  ctx.sessionCtrl.uiMessages.push({ type: 'user', text });
  ctx.steeringQueue.length = 0;
  const abortController = new AbortController();
  ctx.setAbortController(abortController);
  const effectiveMode: AgentMode = preprocess.readOnlyTools && mode !== 'readonly' ? 'readonly' : mode;
  ctx.post({ type: 'generationStart', turnId, phase: preprocess.intent === 'conversational' ? 'CHAT' : effectiveMode.toUpperCase() });
  ctx.post({ type: 'agentStatus', status: 'Preprocessing... good things are in work', phase: 'PREPROCESS' });

  let discoveryContext = '';
  if (!preprocess.skipMethodologyDiscovery && effectiveMode !== 'readonly' && methodology !== 'standard') {
    try {
      discoveryContext = await createExpressHost(ctx).runInteractiveDiscoveryIfNeeded(modelId, text, attachedContext, abortController.signal);
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        ctx.setAbortController(undefined);
        ctx.post({ type: 'generationEnd', turnId });
        return;
      }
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
        client: ctx.client,
        diffProvider: ctx.diffProvider,
        uiMessages: ctx.sessionCtrl.uiMessages,
        history: ctx.sessionCtrl.history,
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
        emitContextUsage: ctx.emitContextUsage,
        post: ctx.post,
        notifyUser: ctx.notifyUser,
        focusChatView: ctx.focusChatView,
        onCompactNeeded: () => ctx.runCompaction(),
        maxTokens,
        autoCompactThreshold: threshold,
      },
      turnId,
      rawText: text,
      turnModelId,
      effectiveMode,
      activePersona,
      preprocess,
      signal: abortController.signal,
    });
  } finally {
    ctx.setAbortController(undefined);
    ctx.steeringQueue.length = 0;
    ctx.post({ type: 'generationEnd', turnId });
    ctx.emitContextUsage();
    await ctx.persistSession();
  }
}
