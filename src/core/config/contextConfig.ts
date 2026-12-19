import * as fs from 'fs';
import * as path from 'path';
import { getRuntimeHost } from '../host/runtimeHost';
import { mergeParsedContextConfig, readHostDefaults } from './contextConfigLoader';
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

export function getContextConfigPath(): string | null {
  const root = getRuntimeHost().getWorkspaceRoot();
  return root ? path.join(root, ...CONFIG_REL) : null;
}

export async function ensureContextConfigPath(): Promise<string | null> {
  const root = getRuntimeHost().getWorkspaceRoot();
  if (!root) return null;
  const dirPath = path.join(root, '.studio_companion', 'config');
  const filePath = path.join(root, ...CONFIG_REL);
  const legacyPath = path.join(root, ...LEGACY_CONFIG_REL);
  try {
    fs.mkdirSync(dirPath, { recursive: true });
    if (!fs.existsSync(filePath)) {
      if (fs.existsSync(legacyPath)) {
        fs.writeFileSync(filePath, fs.readFileSync(legacyPath));
        fs.unlinkSync(legacyPath);
      } else {
        const seed = { model_context_limits: {}, notes: DEFAULT_CONTEXT_CONFIG.notes };
        fs.writeFileSync(filePath, JSON.stringify(seed, null, 2) + '\n', 'utf8');
      }
    }
    return filePath;
  } catch (err) {
    void err;
    return null;
  }
}

export async function readContextConfig(): Promise<ContextConfig> {
  const filePath = await ensureContextConfigPath();
  const vsDef = readHostDefaults();
  if (!filePath) return vsDef;
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8')) as Partial<ContextConfig>;
    return mergeParsedContextConfig(parsed, vsDef);
  } catch (err) {
    void err;
    return vsDef;
  }
}

export async function syncModelsInContextConfig(models: Array<{ id: string; active_context_length: number | null }>): Promise<ContextConfig> {
  const cfg = await readContextConfig();
  const filePath = getContextConfigPath();
  if (!filePath || models.length === 0) return cfg;
  let changed = false;
  for (const m of models) {
    if (!(m.id in cfg.model_context_limits)) {
      cfg.model_context_limits[m.id] = m.active_context_length ?? null;
      changed = true;
    }
  }
  if (changed) {
    try {
      const disk = JSON.parse(fs.readFileSync(filePath, 'utf8')) as Record<string, unknown>;
      disk.model_context_limits = cfg.model_context_limits;
      fs.writeFileSync(filePath, JSON.stringify(disk, null, 2) + '\n', 'utf8');
    } catch (err) {
      void err;
    }
  }
  return cfg;
}

export async function resolveFastModel(fallbackModelId: string): Promise<string> {
  const cfg = await readContextConfig();
  return cfg.fast_model || cfg.routing.small_model || fallbackModelId;
}
