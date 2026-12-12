import * as vscode from 'vscode';
import {
  ContextConfig,
  DEFAULT_CONTEXT_CONFIG,
  DEFAULT_CONTEXT_LIMIT,
  DEFAULT_LOAD_DEFAULTS,
  DEFAULT_MAX_AGENT_STEPS,
  LMStudioLoadDefaults,
  MAX_AGENT_STEPS_CAP,
  resolveEffectiveContextLength,
  resolveMaxAgentSteps,
} from './contextConfigTypes';

export {
  ContextConfig,
  DEFAULT_CONTEXT_CONFIG,
  DEFAULT_CONTEXT_LIMIT,
  DEFAULT_LOAD_DEFAULTS,
  DEFAULT_MAX_AGENT_STEPS,
  LMStudioLoadDefaults,
  MAX_AGENT_STEPS_CAP,
  resolveEffectiveContextLength,
  resolveMaxAgentSteps,
};

const CONFIG_REL = ['.studio_companion', 'config', 'context_config.json'];
const LEGACY_CONFIG_REL = ['.studio_companion', 'context_config.json'];

export function getContextConfigUri(): vscode.Uri | null {
  const root = vscode.workspace.workspaceFolders?.[0]?.uri;
  return root ? vscode.Uri.joinPath(root, ...CONFIG_REL) : null;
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

const posInt = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : null;

export async function readContextConfig(): Promise<ContextConfig> {
  const uri = await ensureContextConfig();
  const fallback = (): ContextConfig => ({
    ...DEFAULT_CONTEXT_CONFIG,
    model_context_limits: {},
    lmstudio_load_defaults: { ...DEFAULT_LOAD_DEFAULTS },
  });
  if (!uri) return fallback();

  try {
    const bytes = await vscode.workspace.fs.readFile(uri);
    const parsed = JSON.parse(Buffer.from(bytes).toString('utf8')) as Partial<ContextConfig>;
    const modelLimits: Record<string, number | null> = {};
    if (parsed.model_context_limits && typeof parsed.model_context_limits === 'object') {
      for (const [k, v] of Object.entries(parsed.model_context_limits)) {
        modelLimits[k] = posInt(v);
      }
    }
    const rawT = parsed.auto_compact_threshold;
    const rawSteps = posInt(parsed.max_agent_steps);
    const rawL = parsed.lmstudio_load_defaults as Partial<LMStudioLoadDefaults> | undefined;
    return {
      default_context_limit: posInt(parsed.default_context_limit) ?? DEFAULT_CONTEXT_LIMIT,
      manual_context_limit: posInt(parsed.manual_context_limit),
      model_context_limits: modelLimits,
      auto_compact_threshold:
        typeof rawT === 'number' && Number.isFinite(rawT) ? Math.min(0.95, Math.max(0.3, rawT)) : DEFAULT_CONTEXT_CONFIG.auto_compact_threshold,
      max_agent_steps: rawSteps !== null ? Math.min(MAX_AGENT_STEPS_CAP, Math.max(1, rawSteps)) : null,
      verify_command: typeof parsed.verify_command === 'string' && parsed.verify_command.trim() ? parsed.verify_command.trim() : null,
      fast_model: typeof parsed.fast_model === 'string' && parsed.fast_model.trim() ? parsed.fast_model.trim() : null,
      lmstudio_load_defaults: {
        context_length: posInt(rawL?.context_length) ?? DEFAULT_LOAD_DEFAULTS.context_length,
        eval_batch_size: posInt(rawL?.eval_batch_size) ?? (rawL?.eval_batch_size === null ? null : DEFAULT_LOAD_DEFAULTS.eval_batch_size),
        max_concurrent_predictions: posInt(rawL?.max_concurrent_predictions) ?? (rawL?.max_concurrent_predictions === null ? null : DEFAULT_LOAD_DEFAULTS.max_concurrent_predictions),
        unified_kv_cache: typeof rawL?.unified_kv_cache === 'boolean' ? rawL.unified_kv_cache : rawL?.unified_kv_cache === null ? null : DEFAULT_LOAD_DEFAULTS.unified_kv_cache,
        gpu_offload: typeof rawL?.gpu_offload === 'number' && rawL.gpu_offload >= 0 ? rawL.gpu_offload : DEFAULT_LOAD_DEFAULTS.gpu_offload,
      },
      notes: typeof parsed.notes === 'string' && parsed.notes.trim() ? parsed.notes : DEFAULT_CONTEXT_CONFIG.notes,
    };
  } catch {
    return fallback();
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
      await vscode.workspace.fs.writeFile(uri, Buffer.from(JSON.stringify(cfg, null, 2) + '\n', 'utf8'));
    } catch { /* Non-fatal */ }
  }
  return cfg;
}

export async function resolveFastModel(primaryModelId: string): Promise<string> {
  const cfg = await readContextConfig();
  const setting = (vscode.workspace.getConfiguration('studioCompanion').get<string>('fastModel') || '').trim();
  return cfg.fast_model || setting || primaryModelId;
}
