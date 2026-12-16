export type RoutingStrategy = 'hybrid' | 'separate_models' | 'single_model_effort';
export type ReasoningEffort = 'none' | 'low' | 'medium' | 'high';
export type ReasoningControlMode = 'auto' | 'api_effort' | 'qwen_no_think' | 'off';
export type DevelopmentGranularity = 1 | 2 | 3;

export interface RoutingConfig {
  strategy: RoutingStrategy;
  small_model: string | null;
  use_llm_router: boolean;
  reasoning_control: ReasoningControlMode;
  default_effort: ReasoningEffort;
}

export interface LMStudioLoadDefaults {
  context_length: number | null;
  eval_batch_size: number | null;
  max_concurrent_predictions: number | null;
  unified_kv_cache: boolean | null;
  gpu_offload: number | null;
  cpu_threads?: number | null;
}

export interface ContextConfig {
  default_context_limit: number;
  manual_context_limit: number | null;
  model_context_limits: Record<string, number | null>;
  auto_compact_threshold: number;
  max_agent_steps: number | null;
  max_tool_retries?: number | null;
  development_granularity?: DevelopmentGranularity | null;
  max_file_lines?: number | null;
  stream_idle_timeout_seconds?: number | null;
  terminal_timeout_seconds?: number | null;
  llm_router_timeout_ms?: number | null;
  stream_batch_interval_ms?: number | null;
  tool_output_max_chars?: number | null;
  verify_command: string | null;
  fast_model: string | null;
  routing: RoutingConfig;
  lmstudio_load_defaults: LMStudioLoadDefaults;
  notes: string;
}

export const DEFAULT_CONTEXT_LIMIT = 8192;
export const DEFAULT_MAX_AGENT_STEPS = 40;
export const MAX_AGENT_STEPS_CAP = 200;
export const DEFAULT_MAX_TOOL_RETRIES = 3;
export const DEFAULT_DEVELOPMENT_GRANULARITY: DevelopmentGranularity = 1;
export const DEFAULT_MAX_FILE_LINES = 100;
export const DEFAULT_STREAM_IDLE_TIMEOUT_SECONDS = 180;
export const DEFAULT_TERMINAL_TIMEOUT_SECONDS = 45;
export const DEFAULT_LLM_ROUTER_TIMEOUT_MS = 2500;
export const DEFAULT_STREAM_BATCH_INTERVAL_MS = 16;
export const DEFAULT_TOOL_OUTPUT_MAX_CHARS = 4500;

export const DEFAULT_ROUTING_CONFIG: RoutingConfig = {
  strategy: 'hybrid',
  small_model: null,
  use_llm_router: true,
  reasoning_control: 'auto',
  default_effort: 'medium',
};

export const DEFAULT_LOAD_DEFAULTS: LMStudioLoadDefaults = {
  context_length: null,
  eval_batch_size: 512,
  max_concurrent_predictions: 1,
  unified_kv_cache: false,
  gpu_offload: null,
  cpu_threads: null,
};

export const DEFAULT_CONTEXT_CONFIG: ContextConfig = {
  default_context_limit: DEFAULT_CONTEXT_LIMIT,
  manual_context_limit: null,
  model_context_limits: {},
  auto_compact_threshold: 0.75,
  max_agent_steps: null,
  max_tool_retries: null,
  development_granularity: DEFAULT_DEVELOPMENT_GRANULARITY,
  max_file_lines: DEFAULT_MAX_FILE_LINES,
  stream_idle_timeout_seconds: DEFAULT_STREAM_IDLE_TIMEOUT_SECONDS,
  terminal_timeout_seconds: DEFAULT_TERMINAL_TIMEOUT_SECONDS,
  llm_router_timeout_ms: DEFAULT_LLM_ROUTER_TIMEOUT_MS,
  stream_batch_interval_ms: DEFAULT_STREAM_BATCH_INTERVAL_MS,
  tool_output_max_chars: DEFAULT_TOOL_OUTPUT_MAX_CHARS,
  verify_command: null,
  fast_model: null,
  routing: { ...DEFAULT_ROUTING_CONFIG },
  lmstudio_load_defaults: { ...DEFAULT_LOAD_DEFAULTS },
  notes:
    'Edit model_context_limits, max_agent_steps, max_tool_retries, development_granularity, timeouts, fast_model, routing, and lmstudio_load_defaults.',
};

export function resolveClampedInt(fromConfig: number | null | undefined, fromSetting: number | null | undefined, def: number, min: number, max: number): number {
  const c = typeof fromConfig === 'number' && Number.isFinite(fromConfig) ? Math.floor(fromConfig) : null;
  const s = typeof fromSetting === 'number' && Number.isFinite(fromSetting) ? Math.floor(fromSetting) : null;
  return Math.min(max, Math.max(min, c ?? s ?? def));
}

export function resolveMaxAgentSteps(config: Pick<ContextConfig, 'max_agent_steps'>, settingValue?: number | null): number {
  return resolveClampedInt(config.max_agent_steps, settingValue, DEFAULT_MAX_AGENT_STEPS, 1, MAX_AGENT_STEPS_CAP);
}

export function resolveMaxToolRetries(config: Pick<ContextConfig, 'max_tool_retries'>, settingValue?: number | null): number {
  return resolveClampedInt(config.max_tool_retries, settingValue, DEFAULT_MAX_TOOL_RETRIES, 1, 10);
}

export function resolveDevelopmentGranularity(config: Pick<ContextConfig, 'development_granularity'>, settingValue?: number | null): DevelopmentGranularity {
  const val = resolveClampedInt(config.development_granularity, settingValue, DEFAULT_DEVELOPMENT_GRANULARITY, 1, 3);
  return val as DevelopmentGranularity;
}

export function resolveMaxFileLines(config: Pick<ContextConfig, 'max_file_lines'>, settingValue?: number | null): number {
  return resolveClampedInt(config.max_file_lines, settingValue, DEFAULT_MAX_FILE_LINES, 20, 2000);
}

export function resolveEffectiveContextLength(modelId: string, detectedActive: number | null, config: ContextConfig): number {
  const validDetected = typeof detectedActive === 'number' && Number.isFinite(detectedActive) && detectedActive > 0 ? Math.floor(detectedActive) : null;
  const perModelRaw = modelId ? config.model_context_limits[modelId] : null;
  const perModel = typeof perModelRaw === 'number' && Number.isFinite(perModelRaw) && perModelRaw > 0 ? Math.floor(perModelRaw) : null;
  if (perModel !== null) return perModel;
  const validManual = typeof config.manual_context_limit === 'number' && Number.isFinite(config.manual_context_limit) && config.manual_context_limit > 0 ? Math.floor(config.manual_context_limit) : null;
  if (validManual !== null) return validDetected !== null ? Math.min(validDetected, validManual) : validManual;
  if (validDetected !== null) return validDetected;
  return config.default_context_limit > 0 ? config.default_context_limit : DEFAULT_CONTEXT_LIMIT;
}
