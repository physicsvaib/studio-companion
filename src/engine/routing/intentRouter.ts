import { DEFAULT_LLM_ROUTER_TIMEOUT_MS, RoutingConfig, resolveClampedInt } from '../../core/config/contextConfigTypes';
import { LMStudioClient } from '../../infra/llm/client';
import { LMStudioModel } from '../../infra/llm/types';
import { PreprocessResult, classifyUserIntent } from './preprocess';
import { RouteDecision, RouteTier, buildRouteDecision } from './routeDecision';

export { RouteDecision, RouteTier, buildRouteDecision };

const ROUTER_SYSTEM_PROMPT =
  'Classify the user message for a coding assistant. Reply with ONLY one token: CHAT (greeting, small talk, simple general chat needing no tools), QA (question, explanation, status check, or request for guidance/advice/recommendations — including "how do I...", "what should we...", "guide me..."), or AGENT (explicit imperative command to write/edit code, run commands, fix files, or build something).';

function mapLlmTokenToDecision(
  cleaned: string,
  opts: Parameters<typeof resolveTurnRoute>[0],
  basePreprocess: PreprocessResult
): RouteDecision | null {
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
  return null;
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
      [{ role: 'system', content: ROUTER_SYSTEM_PROMPT }, { role: 'user', content: `${opts.rawText.slice(0, 600)}\n/no_think` }],
      combinedSignal,
      0
    );
    const cleaned = raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim().toUpperCase();
    const mapped = mapLlmTokenToDecision(cleaned, opts, basePreprocess);
    if (mapped) return mapped;
  } catch (err) {
    console.warn('[intentRouter] fallback to deterministic classifier:', err);
  }

  return buildRouteDecision({ ...opts, preprocess: basePreprocess });
}
