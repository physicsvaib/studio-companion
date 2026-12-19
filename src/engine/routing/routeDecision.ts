import { ReasoningControlMode, ReasoningEffort, RoutingConfig } from '../../core/config/contextConfigTypes';
import { LMStudioModel } from '../../infra/llm/types';
import { PreprocessResult } from './preprocess';

export type RouteTier = 'chat_no_think' | 'qa_light' | 'agent_deep';

export interface RouteDecision {
  tier: RouteTier;
  targetModelId: string;
  reasoningEffort: ReasoningEffort;
  reasoningControl: ReasoningControlMode;
  preprocess: PreprocessResult;
  viaLlmRouter: boolean;
}

function isComplexityHint(text: string): boolean {
  return text.length > 220 || /\b(architect|design|refactor|debug|race\s+condition|performance|security|memory|crash|oom|why\s+is\s+.*\s+failing|step\s+by\s+step|plan)\b/i.test(text);
}

function pickSmallModel(turnModelId: string, routing: RoutingConfig, fastModel: string | null, availableModels: LMStudioModel[]): string {
  const candidate = routing.small_model || fastModel;
  if (!candidate) return turnModelId;
  if (availableModels.length === 0 || availableModels.some((m) => m.id === candidate)) return candidate;
  return turnModelId;
}

export function buildRouteDecision(opts: {
  rawText: string;
  turnModelId: string;
  routing: RoutingConfig;
  fastModel: string | null;
  availableModels: LMStudioModel[];
  preprocess: PreprocessResult;
  tierOverride?: RouteTier;
  viaLlmRouter?: boolean;
}): RouteDecision {
  const { rawText, turnModelId, routing, fastModel, availableModels, preprocess, viaLlmRouter = false } = opts;
  const defaultTier: RouteTier =
    preprocess.intent === 'conversational' ? 'chat_no_think' : preprocess.intent === 'qa_inspect' ? 'qa_light' : 'agent_deep';
  const tier = opts.tierOverride ?? defaultTier;

  const smallModelId = pickSmallModel(turnModelId, routing, fastModel, availableModels);
  const useSmallModel =
    routing.strategy === 'separate_models'
      ? tier === 'chat_no_think' || (tier === 'qa_light' && preprocess.skipTargetFolderPrompt)
      : routing.strategy === 'hybrid'
        ? tier === 'chat_no_think'
        : false;

  const targetModelId = useSmallModel ? smallModelId : turnModelId;

  let reasoningEffort: ReasoningEffort = routing.default_effort;
  if (tier === 'chat_no_think') reasoningEffort = 'none';
  else if (tier === 'qa_light') reasoningEffort = isComplexityHint(rawText) ? 'medium' : 'low';
  else if (tier === 'agent_deep') reasoningEffort = isComplexityHint(rawText) ? 'high' : routing.default_effort;

  return {
    tier,
    targetModelId,
    reasoningEffort,
    reasoningControl: routing.reasoning_control,
    preprocess,
    viaLlmRouter,
  };
}
