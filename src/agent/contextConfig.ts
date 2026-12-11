import * as vscode from 'vscode';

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
  lmstudio_load_defaults: LMStudioLoadDefaults;
  notes: string;
}

export const DEFAULT_CONTEXT_LIMIT = 16384;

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
  lmstudio_load_defaults: { ...DEFAULT_LOAD_DEFAULTS },
  notes:
    'Edit model_context_limits (e.g. "model-id": 8192), manual_context_limit, and lmstudio_load_defaults (eval_batch_size, max_concurrent_predictions, unified_kv_cache, gpu_offload). Falls back to default_context_limit (16384) if undetected.',
};

const CONFIG_REL = ['.studio_companion', 'config', 'context_config.json'];
const LEGACY_CONFIG_REL = ['.studio_companion', 'context_config.json'];

export function getContextConfigUri(): vscode.Uri | null {
  const root = vscode.workspace.workspaceFolders?.[0]?.uri;
  if (!root) return null;
  return vscode.Uri.joinPath(root, ...CONFIG_REL);
}

export async function ensureContextConfig(): Promise<vscode.Uri | null> {
  const root = vscode.workspace.workspaceFolders?.[0]?.uri;
  if (!root) return null;

  const dirUri = vscode.Uri.joinPath(root, '.studio_companion', 'config');
  const fileUri = vscode.Uri.joinPath(root, ...CONFIG_REL);
  const legacyUri = vscode.Uri.joinPath(root, ...LEGACY_CONFIG_REL);

  try {
    await vscode.workspace.fs.createDirectory(dirUri);
    try {
      await vscode.workspace.fs.stat(fileUri);
    } catch {
      try {
        const legacyBytes = await vscode.workspace.fs.readFile(legacyUri);
        await vscode.workspace.fs.writeFile(fileUri, legacyBytes);
        await vscode.workspace.fs.delete(legacyUri, { useTrash: false });
      } catch {
        const content = JSON.stringify(DEFAULT_CONTEXT_CONFIG, null, 2) + '\n';
        await vscode.workspace.fs.writeFile(fileUri, Buffer.from(content, 'utf8'));
      }
    }
    return fileUri;
  } catch {
    return null;
  }
}

export async function readContextConfig(): Promise<ContextConfig> {
  const uri = await ensureContextConfig();
  if (!uri) {
    return {
      ...DEFAULT_CONTEXT_CONFIG,
      model_context_limits: {},
      lmstudio_load_defaults: { ...DEFAULT_LOAD_DEFAULTS },
    };
  }

  try {
    const bytes = await vscode.workspace.fs.readFile(uri);
    const parsed = JSON.parse(Buffer.from(bytes).toString('utf8')) as Partial<ContextConfig>;

    const defaultLimit =
      typeof parsed.default_context_limit === 'number' &&
      Number.isFinite(parsed.default_context_limit) &&
      parsed.default_context_limit > 0
        ? Math.floor(parsed.default_context_limit)
        : DEFAULT_CONTEXT_LIMIT;

    const manualLimit =
      typeof parsed.manual_context_limit === 'number' &&
      Number.isFinite(parsed.manual_context_limit) &&
      parsed.manual_context_limit > 0
        ? Math.floor(parsed.manual_context_limit)
        : null;

    const modelLimits: Record<string, number | null> = {};
    if (parsed.model_context_limits && typeof parsed.model_context_limits === 'object') {
      for (const [k, v] of Object.entries(parsed.model_context_limits)) {
        if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
          modelLimits[k] = Math.floor(v);
        } else {
          modelLimits[k] = null;
        }
      }
    }

    const rawThreshold = parsed.auto_compact_threshold;
    const threshold =
      typeof rawThreshold === 'number' && Number.isFinite(rawThreshold)
        ? Math.min(0.95, Math.max(0.3, rawThreshold))
        : DEFAULT_CONTEXT_CONFIG.auto_compact_threshold;

    const rawLoad = parsed.lmstudio_load_defaults as Partial<LMStudioLoadDefaults> | undefined;
    const loadDefaults: LMStudioLoadDefaults = {
      context_length:
        typeof rawLoad?.context_length === 'number' && rawLoad.context_length > 0
          ? Math.floor(rawLoad.context_length)
          : DEFAULT_LOAD_DEFAULTS.context_length,
      eval_batch_size:
        typeof rawLoad?.eval_batch_size === 'number' && rawLoad.eval_batch_size > 0
          ? Math.floor(rawLoad.eval_batch_size)
          : rawLoad?.eval_batch_size === null
            ? null
            : DEFAULT_LOAD_DEFAULTS.eval_batch_size,
      max_concurrent_predictions:
        typeof rawLoad?.max_concurrent_predictions === 'number' &&
        rawLoad.max_concurrent_predictions > 0
          ? Math.floor(rawLoad.max_concurrent_predictions)
          : rawLoad?.max_concurrent_predictions === null
            ? null
            : DEFAULT_LOAD_DEFAULTS.max_concurrent_predictions,
      unified_kv_cache:
        typeof rawLoad?.unified_kv_cache === 'boolean'
          ? rawLoad.unified_kv_cache
          : rawLoad?.unified_kv_cache === null
            ? null
            : DEFAULT_LOAD_DEFAULTS.unified_kv_cache,
      gpu_offload:
        typeof rawLoad?.gpu_offload === 'number' && rawLoad.gpu_offload >= 0
          ? rawLoad.gpu_offload
          : DEFAULT_LOAD_DEFAULTS.gpu_offload,
    };

    const notes =
      typeof parsed.notes === 'string' && parsed.notes.trim()
        ? parsed.notes
        : DEFAULT_CONTEXT_CONFIG.notes;

    return {
      default_context_limit: defaultLimit,
      manual_context_limit: manualLimit,
      model_context_limits: modelLimits,
      auto_compact_threshold: threshold,
      lmstudio_load_defaults: loadDefaults,
      notes,
    };
  } catch {
    return {
      ...DEFAULT_CONTEXT_CONFIG,
      model_context_limits: {},
      lmstudio_load_defaults: { ...DEFAULT_LOAD_DEFAULTS },
    };
  }
}

export async function syncModelsInContextConfig(
  models: Array<{ id: string; active_context_length: number | null }>
): Promise<ContextConfig> {
  const cfg = await readContextConfig();
  const uri = getContextConfigUri();
  if (!uri || models.length === 0) return cfg;

  let changed = false;
  for (const m of models) {
    if (!(m.id in cfg.model_context_limits)) {
      cfg.model_context_limits[m.id] = m.active_context_length ?? null;
      changed = true;
    }
  }

  if (changed) {
    try {
      const content = JSON.stringify(cfg, null, 2) + '\n';
      await vscode.workspace.fs.writeFile(uri, Buffer.from(content, 'utf8'));
    } catch {
      // Non-fatal
    }
  }

  return cfg;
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

  if (perModel !== null) {
    return perModel;
  }

  const validManual =
    typeof config.manual_context_limit === 'number' &&
    Number.isFinite(config.manual_context_limit) &&
    config.manual_context_limit > 0
      ? Math.floor(config.manual_context_limit)
      : null;

  if (validManual !== null) {
    return validDetected !== null ? Math.min(validDetected, validManual) : validManual;
  }

  if (validDetected !== null) {
    return validDetected;
  }

  return config.default_context_limit > 0 ? config.default_context_limit : DEFAULT_CONTEXT_LIMIT;
}
