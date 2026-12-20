import * as vscode from 'vscode';
import { AgentMode, MethodologyMode, getMessageTextContent } from '../../infra/llm/types';
import { estimateTextTokens } from '../../engine/context/context';
import { estimateHistoryTokens } from '../../engine/context/compactor';
import { buildSystemPrompt } from '../../engine/loop/loop';
import { getOrGenerateLoadingPack } from '../../engine/context/loadingCompanionLlm';
import { resolveSmartMentions } from '../../engine/context/smartMentions';
import { buildUddGuidanceBlock } from '../../engine/modes/udd/uddPrompt';
import { resolveSkillsForPrompt } from '../../extensions/skillsLoader';
import { resolveTargetFolderIfNeeded } from './turnSetup';
import { ProviderContext, createExpressHost } from './providerHosts';

export async function assembleTurnContextBlocks(opts: {
  ctx: ProviderContext;
  text: string;
  mode: AgentMode;
  skipTargetFolderPrompt: boolean;
  attachment?: { filePath: string; languageId: string; startLine: number; endLine: number; text: string };
  grounding: string;
  chatDigest: string;
}): Promise<string> {
  const { ctx, text, mode } = opts;
  ctx.attachments.syncActiveFile();
  const blocks = ctx.attachments.buildContextBlocks(opts.attachment);
  if (!opts.skipTargetFolderPrompt) {
    const folder = await resolveTargetFolderIfNeeded({ userText: text, mode, hasManualFiles: ctx.attachments.manualFiles.length > 0 });
    if (folder && folder !== '.') blocks.unshift(`Target Folder Selected by User: ${folder}`);
  }
  blocks.push(...(await resolveSmartMentions(text)));
  const skillCtx = await resolveSkillsForPrompt(text);
  if (skillCtx) blocks.push(skillCtx);
  if (opts.grounding) blocks.push(opts.grounding);
  if (opts.chatDigest) blocks.push(opts.chatDigest);
  if (mode === 'udd') { const udd = buildUddGuidanceBlock(text); if (udd) blocks.push(udd); }
  return blocks.join('\n\n');
}

export function createDoubtWaiter(ctx: ProviderContext): (sig: AbortSignal) => Promise<{ skipped: boolean; selected: string[]; otherText: string }> {
  return (sig) => new Promise((res, rej) => {
    const onAbort = () => { ctx.setPendingDoubt(undefined); rej(Object.assign(new Error('Aborted'), { name: 'AbortError' })); };
    if (sig.aborted) return onAbort();
    sig.addEventListener('abort', onAbort, { once: true });
    ctx.setPendingDoubt((a) => { sig.removeEventListener('abort', onAbort); res(a); });
  });
}

export async function compactHistoryIfNearLimit(ctx: ProviderContext, mode: AgentMode, attachedContext: string): Promise<void> {
  const threshold = ctx.modelsCtrl.contextConfig.auto_compact_threshold;
  const maxTokens = ctx.modelsCtrl.getActiveContextLength();
  const sysTokens = estimateTextTokens(getMessageTextContent(buildSystemPrompt(mode).content));
  const currentUsed = Math.max(ctx.sessionCtrl.lastPromptTokens ?? 0, sysTokens + estimateHistoryTokens(ctx.sessionCtrl.history) + estimateTextTokens(attachedContext));
  if (maxTokens && currentUsed >= maxTokens * threshold && ctx.sessionCtrl.history.length >= 2) {
    await ctx.runCompaction();
  }
}

export function emitTurnLoadingPulse(ctx: ProviderContext, turnModelId: string, userPrompt: string, mode: AgentMode, methodology: MethodologyMode): void {
  const enabled = vscode.workspace.getConfiguration('studioCompanion').get<boolean>('enableLoadingGame') ?? true;
  if (!enabled) return;
  const pulseModel = ctx.modelsCtrl.contextConfig.fast_model || turnModelId;
  void getOrGenerateLoadingPack({ client: ctx.client, modelId: pulseModel, userPrompt, mode, methodology, forceRefresh: true })
    .then((pack) => ctx.post({ type: 'loadingGamePack', pack }));
}

export async function runMethodologyDiscovery(opts: {
  ctx: ProviderContext;
  modelId: string;
  text: string;
  attachedContext: string;
  effectiveMode: AgentMode;
  methodology: MethodologyMode;
  continueRequested: boolean;
  skipMethodologyDiscovery?: boolean;
  turnId: string;
  signal: AbortSignal;
}): Promise<{ aborted: boolean; context: string }> {
  if (opts.continueRequested || opts.skipMethodologyDiscovery || opts.effectiveMode === 'readonly' || opts.methodology === 'standard') {
    return { aborted: false, context: '' };
  }
  try {
    const context = await createExpressHost(opts.ctx).runInteractiveDiscoveryIfNeeded(opts.modelId, opts.text, opts.attachedContext, opts.signal);
    return { aborted: false, context };
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      opts.ctx.setAbortController(undefined);
      opts.ctx.post({ type: 'generationEnd', turnId: opts.turnId });
      return { aborted: true, context: '' };
    }
    return { aborted: false, context: '' };
  }
}
