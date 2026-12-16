import { LMStudioClient } from '../../infra/llm/client';
import { LMStudioModel } from '../../infra/llm/types';
import { DEFAULT_LLM_ROUTER_TIMEOUT_MS, ReasoningControlMode, ReasoningEffort, RoutingConfig, resolveClampedInt } from '../../core/config/contextConfigTypes';
import { PreprocessResult, classifyUserIntent } from './preprocess';

export type RouteTier = 'chat_no_think' | 'qa_light' | 'agent_deep';

export interface RouteDecision {
  tier: RouteTier;
  targetModelId: string;
  reasoningEffort: ReasoningEffort;
  reasoningControl: ReasoningControlMode;
  preprocess: PreprocessResult;
  viaLlmRouter: boolean;
}

const ROUTER_SYSTEM_PROMPT =
  'Classify the user message for a coding assistant. Reply with ONLY one token: CHAT (greeting, small talk, simple general chat needing no tools), QA (question, explanation, status check, or request for guidance/advice/recommendations — including "how do I...", "what should we...", "guide me..."), or AGENT (explicit imperative command to write/edit code, run commands, fix files, or build something).';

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

export async function resolveTurnRoute(opts: {
  client: LMStudioClient;
  rawText: string;
  hasAttachments: boolean;
  turnModelId: string;
  routing: RoutingConfig;
  fastModel: string | null;
  availableModels: LMStudioModel[];
  llmRouterTimeoutMs?: number | null;
  signal?: AbortSignal;
}): Promise<RouteDecision> {
  const basePreprocess = classifyUserIntent(opts.rawText, opts.hasAttachments);
  if (basePreprocess.intent === 'conversational' || basePreprocess.intent === 'qa_inspect' || opts.hasAttachments) {
    return buildRouteDecision({ ...opts, preprocess: basePreprocess });
  }

  const candidate = opts.routing.small_model || opts.fastModel;
  const hasCandidate = Boolean(candidate && (opts.availableModels.length === 0 || opts.availableModels.some((m) => m.id === candidate)));
  if (!opts.routing.use_llm_router || !candidate || !hasCandidate) {
    return buildRouteDecision({ ...opts, preprocess: basePreprocess });
  }

  try {
    const routerTimeoutMs = resolveClampedInt(opts.llmRouterTimeoutMs, null, DEFAULT_LLM_ROUTER_TIMEOUT_MS, 500, 30000);
    const timeoutSignal = AbortSignal.timeout(routerTimeoutMs);
    const combinedSignal = opts.signal ? AbortSignal.any([opts.signal, timeoutSignal]) : timeoutSignal;
    const raw = await opts.client.completeOnce(
      candidate,
      [
        { role: 'system', content: ROUTER_SYSTEM_PROMPT },
        { role: 'user', content: `${opts.rawText.slice(0, 600)}\n/no_think` },
      ],
      combinedSignal,
      0
    );
    const cleaned = raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim().toUpperCase();
    if (cleaned.startsWith('CHAT')) {
      return buildRouteDecision({
        ...opts,
        tierOverride: 'chat_no_think',
        viaLlmRouter: true,
        preprocess: {
          ...basePreprocess,
          intent: 'conversational',
          reason: 'Routed to lightweight chat (no tools / no thinking)',
          useTools: false,
          readOnlyTools: true,
          skipMethodologyDiscovery: true,
          skipExpressPlanner: true,
          skipTargetFolderPrompt: true,
          temperatureOverride: 0.2,
          maxTokensOverride: 512,
        },
      });
    }
    if (cleaned.startsWith('QA')) {
      return buildRouteDecision({
        ...opts,
        tierOverride: 'qa_light',
        viaLlmRouter: true,
        preprocess: {
          ...basePreprocess,
          intent: 'qa_inspect',
          reason: 'Routed to light Q&A (read-only)',
          useTools: true,
          readOnlyTools: true,
          skipMethodologyDiscovery: true,
          skipExpressPlanner: true,
        },
      });
    }
    if (cleaned.startsWith('AGENT')) {
      return buildRouteDecision({ ...opts, tierOverride: 'agent_deep', viaLlmRouter: true, preprocess: basePreprocess });
    }
  } catch {
    // Fall back to deterministic classifier on timeout or router error
  }

  return buildRouteDecision({ ...opts, preprocess: basePreprocess });
}
