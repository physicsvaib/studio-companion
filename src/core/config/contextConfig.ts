import * as vscode from 'vscode';
import { getActiveWorkspaceRootUri } from '../../infra/storage/workspaceRoot';
import {
  ContextConfig, DEFAULT_CONTEXT_CONFIG, DEFAULT_CONTEXT_LIMIT, DEFAULT_DEVELOPMENT_GRANULARITY,
  DEFAULT_LLM_ROUTER_TIMEOUT_MS, DEFAULT_LOAD_DEFAULTS, DEFAULT_MAX_AGENT_STEPS, DEFAULT_MAX_TOOL_RETRIES,
  DEFAULT_ROUTING_CONFIG, DEFAULT_STREAM_BATCH_INTERVAL_MS, DEFAULT_STREAM_IDLE_TIMEOUT_SECONDS,
  DEFAULT_TERMINAL_TIMEOUT_SECONDS, DEFAULT_TOOL_OUTPUT_MAX_CHARS, DevelopmentGranularity,
  LMStudioLoadDefaults, MAX_AGENT_STEPS_CAP, ReasoningControlMode, ReasoningEffort, RoutingConfig,
  RoutingStrategy, resolveClampedInt, resolveDevelopmentGranularity, resolveEffectiveContextLength,
  resolveMaxAgentSteps, resolveMaxToolRetries,
} from './contextConfigTypes';

export {
  ContextConfig, DEFAULT_CONTEXT_CONFIG, DEFAULT_CONTEXT_LIMIT, DEFAULT_DEVELOPMENT_GRANULARITY,
  DEFAULT_LLM_ROUTER_TIMEOUT_MS, DEFAULT_LOAD_DEFAULTS, DEFAULT_MAX_AGENT_STEPS, DEFAULT_MAX_TOOL_RETRIES,
  DEFAULT_ROUTING_CONFIG, DEFAULT_STREAM_BATCH_INTERVAL_MS, DEFAULT_STREAM_IDLE_TIMEOUT_SECONDS,
  DEFAULT_TERMINAL_TIMEOUT_SECONDS, DEFAULT_TOOL_OUTPUT_MAX_CHARS, DevelopmentGranularity,
  LMStudioLoadDefaults, MAX_AGENT_STEPS_CAP, ReasoningControlMode, ReasoningEffort, RoutingConfig,
  RoutingStrategy, resolveClampedInt, resolveDevelopmentGranularity, resolveEffectiveContextLength,
  resolveMaxAgentSteps, resolveMaxToolRetries,
};

const CONFIG_REL = ['.studio_companion', 'config', 'context_config.json'];
const LEGACY_CONFIG_REL = ['.studio_companion', 'context_config.json'];

export function getContextConfigUri(): vscode.Uri | null {
  const root = getActiveWorkspaceRootUri();
  return root ? vscode.Uri.joinPath(root, ...CONFIG_REL) : null;
}

export async function ensureContextConfig(): Promise<vscode.Uri | null> {
  const root = getActiveWorkspaceRootUri();
  if (!root) return null;
  const dirUri = vscode.Uri.joinPath(root, '.studio_companion', 'config');
  const fileUri = vscode.Uri.joinPath(root, ...CONFIG_REL);
  const legacyUri = vscode.Uri.joinPath(root, ...LEGACY_CONFIG_REL);
  try {
    await vscode.workspace.fs.createDirectory(dirUri);
    try { await vscode.workspace.fs.stat(fileUri); }
    catch {
      try {
        await vscode.workspace.fs.writeFile(fileUri, await vscode.workspace.fs.readFile(legacyUri));
        await vscode.workspace.fs.delete(legacyUri, { useTrash: false });
      } catch {
        const seed = { model_context_limits: {}, notes: DEFAULT_CONTEXT_CONFIG.notes };
        await vscode.workspace.fs.writeFile(fileUri, Buffer.from(JSON.stringify(seed, null, 2) + '\n', 'utf8'));
      }
    }
    return fileUri;
  } catch { return null; }
}

const posInt = (v: unknown): number | null => typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : null;
const nonNegInt = (v: unknown): number | null => typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : null;
const pick = <T extends string>(v: unknown, allowed: readonly T[], def: T): T =>
  typeof v === 'string' && (allowed as readonly string[]).includes(v) ? (v as T) : def;
const trimOrNull = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null);

function readVsCodeDefaults(): ContextConfig {
  const cfg = vscode.workspace.getConfiguration('studioCompanion');
  const rawThresh = cfg.get<number>('autoCompactThreshold');
  const rawGpu = cfg.get<number | null>('lmstudioLoadGpuOffload');
  return {
    default_context_limit: posInt(cfg.get<number>('defaultContextLimit')) ?? DEFAULT_CONTEXT_LIMIT,
    manual_context_limit: posInt(cfg.get<number | null>('manualContextLimit')),
    model_context_limits: {},
    auto_compact_threshold: typeof rawThresh === 'number' && Number.isFinite(rawThresh) ? Math.min(0.95, Math.max(0.3, rawThresh)) : DEFAULT_CONTEXT_CONFIG.auto_compact_threshold,
    max_agent_steps: posInt(cfg.get<number>('maxAgentSteps')),
    max_tool_retries: posInt(cfg.get<number>('maxToolRetries')),
    development_granularity: resolveClampedInt(null, cfg.get<number>('developmentGranularity'), DEFAULT_DEVELOPMENT_GRANULARITY, 1, 3) as DevelopmentGranularity,
    stream_idle_timeout_seconds: resolveClampedInt(null, cfg.get<number>('streamIdleTimeoutSeconds'), DEFAULT_STREAM_IDLE_TIMEOUT_SECONDS, 15, 1800),
    terminal_timeout_seconds: resolveClampedInt(null, cfg.get<number>('terminalTimeoutSeconds'), DEFAULT_TERMINAL_TIMEOUT_SECONDS, 5, 600),
    llm_router_timeout_ms: resolveClampedInt(null, cfg.get<number>('llmRouterTimeoutMs'), DEFAULT_LLM_ROUTER_TIMEOUT_MS, 500, 30000),
    stream_batch_interval_ms: resolveClampedInt(null, cfg.get<number>('streamBatchIntervalMs'), DEFAULT_STREAM_BATCH_INTERVAL_MS, 0, 250),
    tool_output_max_chars: resolveClampedInt(null, cfg.get<number>('toolOutputMaxChars'), DEFAULT_TOOL_OUTPUT_MAX_CHARS, 500, 20000),
    verify_command: trimOrNull(cfg.get<string>('verifyCommand')),
    fast_model: trimOrNull(cfg.get<string>('fastModel')),
    routing: {
      strategy: pick(cfg.get<string>('routingStrategy'), ['hybrid', 'separate_models', 'single_model_effort'] as const, DEFAULT_ROUTING_CONFIG.strategy),
      small_model: trimOrNull(cfg.get<string>('smallModel')),
      use_llm_router: typeof cfg.get<boolean>('useLlmRouter') === 'boolean' ? Boolean(cfg.get<boolean>('useLlmRouter')) : DEFAULT_ROUTING_CONFIG.use_llm_router,
      reasoning_control: pick(cfg.get<string>('reasoningControl'), ['auto', 'api_effort', 'qwen_no_think', 'off'] as const, DEFAULT_ROUTING_CONFIG.reasoning_control),
      default_effort: pick(cfg.get<string>('defaultReasoningEffort'), ['none', 'low', 'medium', 'high'] as const, DEFAULT_ROUTING_CONFIG.default_effort),
    },
    lmstudio_load_defaults: {
      context_length: posInt(cfg.get<number | null>('lmstudioLoadContextLength')) ?? DEFAULT_LOAD_DEFAULTS.context_length,
      eval_batch_size: posInt(cfg.get<number | null>('lmstudioLoadEvalBatchSize')) ?? DEFAULT_LOAD_DEFAULTS.eval_batch_size,
      max_concurrent_predictions: posInt(cfg.get<number | null>('lmstudioLoadMaxConcurrentPredictions')) ?? DEFAULT_LOAD_DEFAULTS.max_concurrent_predictions,
      unified_kv_cache: typeof cfg.get<boolean>('lmstudioLoadUnifiedKvCache') === 'boolean' ? Boolean(cfg.get<boolean>('lmstudioLoadUnifiedKvCache')) : DEFAULT_LOAD_DEFAULTS.unified_kv_cache,
      gpu_offload: typeof rawGpu === 'number' && rawGpu >= 0 ? rawGpu : DEFAULT_LOAD_DEFAULTS.gpu_offload,
      cpu_threads: posInt(cfg.get<number | null>('lmstudioLoadCpuThreads')) ?? DEFAULT_LOAD_DEFAULTS.cpu_threads,
    },
    notes: DEFAULT_CONTEXT_CONFIG.notes,
  };
}

export async function readContextConfig(): Promise<ContextConfig> {
  const uri = await ensureContextConfig();
  const vsDef = readVsCodeDefaults();
  if (!uri) return vsDef;
  try {
    const parsed = JSON.parse(Buffer.from(await vscode.workspace.fs.readFile(uri)).toString('utf8')) as Partial<ContextConfig>;
    const modelLimits: Record<string, number | null> = {};
    if (parsed.model_context_limits && typeof parsed.model_context_limits === 'object') {
      for (const [k, v] of Object.entries(parsed.model_context_limits)) modelLimits[k] = posInt(v);
    }
    const rawT = parsed.auto_compact_threshold;
    const rawL = parsed.lmstudio_load_defaults as Partial<LMStudioLoadDefaults> | undefined;
    const rawR = parsed.routing as Partial<RoutingConfig> | undefined;
    return {
      default_context_limit: posInt(parsed.default_context_limit) ?? vsDef.default_context_limit,
      manual_context_limit: posInt(parsed.manual_context_limit) ?? vsDef.manual_context_limit,
      model_context_limits: modelLimits,
      auto_compact_threshold: typeof rawT === 'number' && Number.isFinite(rawT) ? Math.min(0.95, Math.max(0.3, rawT)) : vsDef.auto_compact_threshold,
      max_agent_steps: posInt(parsed.max_agent_steps) !== null ? resolveClampedInt(posInt(parsed.max_agent_steps), null, DEFAULT_MAX_AGENT_STEPS, 1, MAX_AGENT_STEPS_CAP) : null,
      max_tool_retries: posInt(parsed.max_tool_retries) !== null ? resolveClampedInt(posInt(parsed.max_tool_retries), null, DEFAULT_MAX_TOOL_RETRIES, 1, 10) : null,
      development_granularity: resolveClampedInt(posInt(parsed.development_granularity), vsDef.development_granularity, DEFAULT_DEVELOPMENT_GRANULARITY, 1, 3) as DevelopmentGranularity,
      stream_idle_timeout_seconds: resolveClampedInt(posInt(parsed.stream_idle_timeout_seconds), vsDef.stream_idle_timeout_seconds, DEFAULT_STREAM_IDLE_TIMEOUT_SECONDS, 15, 1800),
      terminal_timeout_seconds: resolveClampedInt(posInt(parsed.terminal_timeout_seconds), vsDef.terminal_timeout_seconds, DEFAULT_TERMINAL_TIMEOUT_SECONDS, 5, 600),
      llm_router_timeout_ms: resolveClampedInt(posInt(parsed.llm_router_timeout_ms), vsDef.llm_router_timeout_ms, DEFAULT_LLM_ROUTER_TIMEOUT_MS, 500, 30000),
      stream_batch_interval_ms: resolveClampedInt(nonNegInt(parsed.stream_batch_interval_ms), vsDef.stream_batch_interval_ms, DEFAULT_STREAM_BATCH_INTERVAL_MS, 0, 250),
      tool_output_max_chars: resolveClampedInt(posInt(parsed.tool_output_max_chars), vsDef.tool_output_max_chars, DEFAULT_TOOL_OUTPUT_MAX_CHARS, 500, 20000),
      verify_command: trimOrNull(parsed.verify_command) ?? vsDef.verify_command,
      fast_model: trimOrNull(parsed.fast_model) ?? vsDef.fast_model,
      routing: {
        strategy: pick(rawR?.strategy, ['hybrid', 'separate_models', 'single_model_effort'] as const, vsDef.routing.strategy),
        small_model: trimOrNull(rawR?.small_model) ?? vsDef.routing.small_model,
        use_llm_router: typeof rawR?.use_llm_router === 'boolean' ? rawR.use_llm_router : vsDef.routing.use_llm_router,
        reasoning_control: pick(rawR?.reasoning_control, ['auto', 'api_effort', 'qwen_no_think', 'off'] as const, vsDef.routing.reasoning_control),
        default_effort: pick(rawR?.default_effort, ['none', 'low', 'medium', 'high'] as const, vsDef.routing.default_effort),
      },
      lmstudio_load_defaults: {
        context_length: posInt(rawL?.context_length) ?? vsDef.lmstudio_load_defaults.context_length,
        eval_batch_size: posInt(rawL?.eval_batch_size) ?? (rawL?.eval_batch_size === null ? null : vsDef.lmstudio_load_defaults.eval_batch_size),
        max_concurrent_predictions: posInt(rawL?.max_concurrent_predictions) ?? (rawL?.max_concurrent_predictions === null ? null : vsDef.lmstudio_load_defaults.max_concurrent_predictions),
        unified_kv_cache: typeof rawL?.unified_kv_cache === 'boolean' ? rawL.unified_kv_cache : rawL?.unified_kv_cache === null ? null : vsDef.lmstudio_load_defaults.unified_kv_cache,
        gpu_offload: typeof rawL?.gpu_offload === 'number' && rawL.gpu_offload >= 0 ? rawL.gpu_offload : vsDef.lmstudio_load_defaults.gpu_offload,
        cpu_threads: posInt(rawL?.cpu_threads) ?? (rawL?.cpu_threads === null ? null : vsDef.lmstudio_load_defaults.cpu_threads),
      },
      notes: typeof parsed.notes === 'string' && parsed.notes.trim() ? parsed.notes : vsDef.notes,
    };
  } catch { return vsDef; }
}

export async function syncModelsInContextConfig(models: Array<{ id: string; active_context_length: number | null }>): Promise<ContextConfig> {
  const cfg = await readContextConfig();
  const uri = getContextConfigUri();
  if (!uri || models.length === 0) return cfg;
  let changed = false;
  for (const m of models) {
    if (!(m.id in cfg.model_context_limits)) { cfg.model_context_limits[m.id] = m.active_context_length ?? null; changed = true; }
  }
  if (changed) {
    try {
      const disk = JSON.parse(Buffer.from(await vscode.workspace.fs.readFile(uri)).toString('utf8')) as Record<string, unknown>;
      disk.model_context_limits = cfg.model_context_limits;
      await vscode.workspace.fs.writeFile(uri, Buffer.from(JSON.stringify(disk, null, 2) + '\n', 'utf8'));
    } catch { /* ignore */ }
  }
  return cfg;
}

export async function resolveFastModel(fallbackModelId: string): Promise<string> {
  const cfg = await readContextConfig();
  return cfg.fast_model || cfg.routing.small_model || fallbackModelId;
}
