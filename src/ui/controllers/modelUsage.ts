import * as vscode from 'vscode';
import { AgentMode, ChatMessage, LMStudioModel, MethodologyMode, getMessageTextContent } from '../../infra/llm/types';
import { estimateTextTokens } from '../../engine/context/context';
import { estimateHistoryTokens } from '../../engine/context/compactor';
import { buildSystemPrompt } from '../../engine/loop/loop';
import { ContextConfig } from '../../core/config/contextConfig';

export function pickDefaultModelId(models: LMStudioModel[]): string {
  if (models.length === 0) return '';
  const defModel = (vscode.workspace.getConfiguration('studioCompanion').get<string>('defaultModel') || '').trim();
  const preferred = defModel ? models.find((m) => m.id === defModel) : undefined;
  const loaded = models.find((m) => m.state === 'loaded');
  return (preferred || loaded || models[0]).id;
}

export function resolveModelTargetContext(modelId: string, cfg: ContextConfig): number {
  const perModel = cfg.model_context_limits[modelId] ?? null;
  return (
    perModel ??
    cfg.manual_context_limit ??
    cfg.lmstudio_load_defaults.context_length ??
    cfg.default_context_limit
  );
}

export function buildContextUsagePayload(opts: {
  selectedModelId: string;
  model: LMStudioModel | undefined;
  maxTokens: number;
  contextConfig: ContextConfig;
  lastTokensPerSec: number | null;
  mode: AgentMode;
  methodology: MethodologyMode;
  history: ChatMessage[];
  attachmentTokens: number;
  lastPromptTokens: number | null;
}): Record<string, unknown> {
  const perModelLimit = opts.selectedModelId
    ? (opts.contextConfig.model_context_limits[opts.selectedModelId] ?? null)
    : null;
  const manualLimit = perModelLimit ?? opts.contextConfig.manual_context_limit;
  const sysTokens = estimateTextTokens(getMessageTextContent(buildSystemPrompt(opts.mode, opts.methodology).content));
  const historyTokens = estimateHistoryTokens(opts.history);
  const estimatedTotal = sysTokens + historyTokens + opts.attachmentTokens;
  const totalTokens = opts.lastPromptTokens !== null ? Math.max(opts.lastPromptTokens, estimatedTotal) : estimatedTotal;
  return {
    type: 'contextUsage',
    totalTokens,
    maxTokens: opts.maxTokens,
    modelMaxTokens: opts.model?.max_context_length ?? null,
    manualLimit,
    systemTokens: sysTokens,
    historyTokens,
    attachmentTokens: opts.attachmentTokens,
    tokensPerSec: opts.lastTokensPerSec,
  };
}
