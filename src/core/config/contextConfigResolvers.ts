import {
  ContextConfig,
  DEFAULT_CONTEXT_LIMIT,
  DEFAULT_DEVELOPMENT_GRANULARITY,
  DEFAULT_MAX_AGENT_STEPS,
  DEFAULT_MAX_FILE_LINES,
  DEFAULT_MAX_TOOL_RETRIES,
  DevelopmentGranularity,
  MAX_AGENT_STEPS_CAP,
} from './contextConfigTypes';

export function resolveClampedInt(
  fromConfig: number | null | undefined,
  fromSetting: number | null | undefined,
  def: number,
  min: number,
  max: number,
): number {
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

export function resolveDevelopmentGranularity(
  config: Pick<ContextConfig, 'development_granularity'>,
  settingValue?: number | null,
): DevelopmentGranularity {
  const val = resolveClampedInt(config.development_granularity, settingValue, DEFAULT_DEVELOPMENT_GRANULARITY, 1, 3);
  return val as DevelopmentGranularity;
}

export function resolveMaxFileLines(config: Pick<ContextConfig, 'max_file_lines'>, settingValue?: number | null): number {
  return resolveClampedInt(config.max_file_lines, settingValue, DEFAULT_MAX_FILE_LINES, 20, 2000);
}

export function resolveEffectiveContextLength(
  modelId: string,
  detectedActive: number | null,
  config: ContextConfig,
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
  if (validManual !== null) return validDetected !== null ? Math.min(validDetected, validManual) : validManual;
  if (validDetected !== null) return validDetected;
  return config.default_context_limit > 0 ? config.default_context_limit : DEFAULT_CONTEXT_LIMIT;
}
