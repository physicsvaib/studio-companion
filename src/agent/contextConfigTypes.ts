export interface LMStudioLoadDefaults {
  context_length: number | null;
  eval_batch_size: number | null;
  max_concurrent_predictions: number | null;
  unified_kv_cache: boolean | null;
  gpu_offload: number | null;
}

export interface ContextConfig {
  default_context_limit: number;
  manual_context_limit: number | null;
  model_context_limits: Record<string, number | null>;
  auto_compact_threshold: number;
  max_agent_steps: number | null;
  verify_command: string | null;
  fast_model: string | null;
  lmstudio_load_defaults: LMStudioLoadDefaults;
  notes: string;
}

export const DEFAULT_CONTEXT_LIMIT = 8192;
export const DEFAULT_MAX_AGENT_STEPS = 12;
export const MAX_AGENT_STEPS_CAP = 100;

export const DEFAULT_LOAD_DEFAULTS: LMStudioLoadDefaults = {
  context_length: null,
  eval_batch_size: 256,
  max_concurrent_predictions: 1,
  unified_kv_cache: false,
  gpu_offload: null,
};

export const DEFAULT_CONTEXT_CONFIG: ContextConfig = {
  default_context_limit: DEFAULT_CONTEXT_LIMIT,
  manual_context_limit: null,
  model_context_limits: {},
  auto_compact_threshold: 0.75,
  max_agent_steps: null,
  verify_command: null,
  fast_model: null,
  lmstudio_load_defaults: { ...DEFAULT_LOAD_DEFAULTS },
  notes:
    'Edit model_context_limits (e.g. "model-id": 8192), manual_context_limit, max_agent_steps (overrides studioCompanion.maxAgentSteps when set), and lmstudio_load_defaults (eval_batch_size, max_concurrent_predictions, unified_kv_cache, gpu_offload). Falls back to default_context_limit (8192) if undetected.',
};

export function resolveMaxAgentSteps(config: Pick<ContextConfig, 'max_agent_steps'>, settingValue?: number | null): number {
  const fromConfig =
    typeof config.max_agent_steps === 'number' && Number.isFinite(config.max_agent_steps) && Math.floor(config.max_agent_steps) >= 1
      ? Math.floor(config.max_agent_steps)
      : null;
  const fromSetting =
    typeof settingValue === 'number' && Number.isFinite(settingValue) && Math.floor(settingValue) >= 1
      ? Math.floor(settingValue)
      : null;
  const chosen = fromConfig ?? fromSetting ?? DEFAULT_MAX_AGENT_STEPS;
  return Math.min(MAX_AGENT_STEPS_CAP, Math.max(1, chosen));
}

export function resolveEffectiveContextLength(
  modelId: string,
  detectedActive: number | null,
  config: ContextConfig
): number {
  const validDetected =
    typeof detectedActive === 'number' && Number.isFinite(detectedActive) && detectedActive > 0
      ? Math.floor(detectedActive)
      : null;

  const perModelRaw = modelId ? config.model_context_limits[modelId] : null;
  const perModel =
    typeof perModelRaw === 'number' && Number.isFinite(perModelRaw) && perModelRaw > 0
      ? Math.floor(perModelRaw)
      : null;

  if (perModel !== null) return perModel;

  const validManual =
    typeof config.manual_context_limit === 'number' &&
    Number.isFinite(config.manual_context_limit) &&
    config.manual_context_limit > 0
      ? Math.floor(config.manual_context_limit)
      : null;

  if (validManual !== null) {
    return validDetected !== null ? Math.min(validDetected, validManual) : validManual;
  }
  if (validDetected !== null) return validDetected;
  return config.default_context_limit > 0 ? config.default_context_limit : DEFAULT_CONTEXT_LIMIT;
}
