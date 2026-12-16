import * as vscode from 'vscode';
import { normalizeThemeName, writeThemeSelection } from '../../core/config/themeConfig';
import { SCHEMA_ALLOWED_KEYS, SCHEMA_PERF_KEYS } from '../../core/config/settingsSchema';
import { resolveBaseUrlForProviderChange, resolveProviderForUrlChange } from '../../core/config/providerSync';

export type PerformanceProfile = 'low' | 'medium' | 'high' | 'custom';

export interface UiSettingsPayload {
  provider: string;
  baseUrl: string;
  defaultModel: string;
  smallModel: string;
  routingStrategy: string;
  defaultReasoningEffort: string;
  reasoningControl: string;
  useLlmRouter: boolean;
  enableInlineAutocomplete: boolean;
  autocompleteDebounceMs: number;
  autocompleteMaxTokens: number;
  autocompleteContextLines: number;
  developmentGranularity: number;
  maxFileLines: number;
  performanceProfile: PerformanceProfile;
  defaultContextLimit: number;
  lmstudioLoadEvalBatchSize: number;
  lmstudioLoadMaxConcurrentPredictions: number;
  lmstudioLoadUnifiedKvCache: boolean;
  lmstudioLoadGpuOffload: number | null;
  lmstudioLoadCpuThreads: number | null;
  maxAgentSteps: number;
  maxToolRetries: number;
  temperature: number;
  autoCompactThreshold: number;
  streamIdleTimeoutSeconds: number;
  terminalTimeoutSeconds: number;
  llmRouterTimeoutMs: number;
  streamBatchIntervalMs: number;
  toolOutputMaxChars: number;
  verifyCommand: string;
  theme: string;
}

const PERF_PRESETS: Record<'low' | 'medium' | 'high', Record<string, unknown>> = {
  low: {
    defaultContextLimit: 4096, lmstudioLoadEvalBatchSize: 128, lmstudioLoadMaxConcurrentPredictions: 1,
    lmstudioLoadUnifiedKvCache: true, autoCompactThreshold: 0.7, streamBatchIntervalMs: 32,
    toolOutputMaxChars: 2500, defaultReasoningEffort: 'low', developmentGranularity: 1,
  },
  medium: {
    defaultContextLimit: 8192, lmstudioLoadEvalBatchSize: 512, lmstudioLoadMaxConcurrentPredictions: 1, lmstudioLoadGpuOffload: 1,
    lmstudioLoadUnifiedKvCache: false, autoCompactThreshold: 0.8, streamBatchIntervalMs: 16,
    toolOutputMaxChars: 4500, defaultReasoningEffort: 'medium', developmentGranularity: 1,
  },
  high: {
    defaultContextLimit: 16384, lmstudioLoadEvalBatchSize: 512, lmstudioLoadMaxConcurrentPredictions: 2, lmstudioLoadGpuOffload: 1,
    lmstudioLoadUnifiedKvCache: false, autoCompactThreshold: 0.85, streamBatchIntervalMs: 8,
    toolOutputMaxChars: 8000, defaultReasoningEffort: 'high', developmentGranularity: 2,
  },
};

const PERF_KEYS = SCHEMA_PERF_KEYS;

const ALLOWED_KEYS = SCHEMA_ALLOWED_KEYS;

export function readUiSettingsPayload(): UiSettingsPayload {
  const cfg = vscode.workspace.getConfiguration('studioCompanion');
  const rawProf = cfg.get<string>('performanceProfile') || 'medium';
  const performanceProfile: PerformanceProfile =
    rawProf === 'low' || rawProf === 'medium' || rawProf === 'high' || rawProf === 'custom' ? rawProf : 'medium';
  return {
    provider: cfg.get<string>('provider') || 'auto',
    baseUrl: cfg.get<string>('baseUrl') || 'http://localhost:1234',
    defaultModel: (cfg.get<string>('defaultModel') || '').trim(),
    smallModel: (cfg.get<string>('smallModel') || cfg.get<string>('fastModel') || '').trim(),
    routingStrategy: cfg.get<string>('routingStrategy') || 'hybrid',
    defaultReasoningEffort: cfg.get<string>('defaultReasoningEffort') || 'medium',
    reasoningControl: cfg.get<string>('reasoningControl') || 'auto',
    useLlmRouter: cfg.get<boolean>('useLlmRouter') ?? true,
    enableInlineAutocomplete: cfg.get<boolean>('enableInlineAutocomplete') ?? false,
    autocompleteDebounceMs: cfg.get<number>('autocompleteDebounceMs') ?? 350,
    autocompleteMaxTokens: cfg.get<number>('autocompleteMaxTokens') ?? 64,
    autocompleteContextLines: cfg.get<number>('autocompleteContextLines') ?? 40,
    developmentGranularity: cfg.get<number>('developmentGranularity') ?? 1,
    maxFileLines: cfg.get<number>('maxFileLines') ?? 100,
    performanceProfile,
    defaultContextLimit: cfg.get<number>('defaultContextLimit') ?? 8192,
    lmstudioLoadEvalBatchSize: cfg.get<number>('lmstudioLoadEvalBatchSize') ?? 512,
    lmstudioLoadMaxConcurrentPredictions: cfg.get<number>('lmstudioLoadMaxConcurrentPredictions') ?? 1,
    lmstudioLoadUnifiedKvCache: cfg.get<boolean>('lmstudioLoadUnifiedKvCache') ?? false,
    lmstudioLoadGpuOffload: cfg.get<number | null>('lmstudioLoadGpuOffload') ?? null,
    lmstudioLoadCpuThreads: cfg.get<number | null>('lmstudioLoadCpuThreads') ?? null,
    maxAgentSteps: cfg.get<number>('maxAgentSteps') ?? 40,
    maxToolRetries: cfg.get<number>('maxToolRetries') ?? 3,
    temperature: cfg.get<number>('temperature') ?? 0.2,
    autoCompactThreshold: cfg.get<number>('autoCompactThreshold') ?? 0.8,
    streamIdleTimeoutSeconds: cfg.get<number>('streamIdleTimeoutSeconds') ?? 180,
    terminalTimeoutSeconds: cfg.get<number>('terminalTimeoutSeconds') ?? 45,
    llmRouterTimeoutMs: cfg.get<number>('llmRouterTimeoutMs') ?? 2500,
    streamBatchIntervalMs: cfg.get<number>('streamBatchIntervalMs') ?? 16,
    toolOutputMaxChars: cfg.get<number>('toolOutputMaxChars') ?? 4500,
    verifyCommand: (cfg.get<string>('verifyCommand') || '').trim(),
    theme: cfg.get<string>('theme') || 'default',
  };
}

export async function applyUiSettingUpdate(
  key: string,
  value: unknown,
  post: (msg: unknown) => void,
  refreshModels: () => Promise<void>
): Promise<void> {
  if (!ALLOWED_KEYS.has(key)) return;
  const cfg = vscode.workspace.getConfiguration('studioCompanion');
  await cfg.update(key, value, vscode.ConfigurationTarget.Global);
  if (key === 'smallModel') await cfg.update('fastModel', value, vscode.ConfigurationTarget.Global);
  if (key === 'performanceProfile' && (value === 'low' || value === 'medium' || value === 'high')) {
    const preset = PERF_PRESETS[value];
    for (const [pk, pv] of Object.entries(preset)) {
      await cfg.update(pk, pv, vscode.ConfigurationTarget.Global);
    }
  } else if (PERF_KEYS.has(key)) {
    await cfg.update('performanceProfile', 'custom', vscode.ConfigurationTarget.Global);
  }
  if (key === 'theme') {
    const themeCfg = await writeThemeSelection(normalizeThemeName(String(value || '')));
    post({ type: 'themeChanged', theme: themeCfg.theme, fontFamily: themeCfg.fontFamily, overrides: themeCfg.overrides });
  }
  if (key === 'provider') {
    const nextUrl = resolveBaseUrlForProviderChange(String(value || ''), cfg.get<string>('baseUrl') || '');
    if (nextUrl) await cfg.update('baseUrl', nextUrl, vscode.ConfigurationTarget.Global);
  } else if (key === 'baseUrl') {
    const nextProvider = resolveProviderForUrlChange(String(value || ''), cfg.get<string>('provider') || 'auto');
    if (nextProvider) await cfg.update('provider', nextProvider, vscode.ConfigurationTarget.Global);
  }
  post({ type: 'uiSettings', settings: readUiSettingsPayload() });
  if (key === 'provider' || key === 'baseUrl') await refreshModels();
}

export async function pickModelForSetting(
  listModels: () => Promise<Array<{ id: string; state?: string }>>,
  key: 'fastModel' | 'smallModel' | 'defaultModel',
  label: string
): Promise<void> {
  try {
    const models = await listModels();
    const items: Array<vscode.QuickPickItem & { modelId: string }> = [
      { label: '$(circle-slash) Clear / Auto', description: 'Use default behavior', modelId: '' },
      ...models.map((m) => ({
        label: `${m.state === 'loaded' ? '$(check) ' : ''}${m.id}`,
        description: m.state === 'loaded' ? 'loaded' : 'not loaded',
        modelId: m.id,
      })),
    ];
    const picked = await vscode.window.showQuickPick(items, { placeHolder: `Select ${label}` });
    if (!picked) return;
    const cfg = vscode.workspace.getConfiguration('studioCompanion');
    await cfg.update(key, picked.modelId, vscode.ConfigurationTarget.Global);
    if (key === 'fastModel' || key === 'smallModel') {
      await cfg.update(key === 'fastModel' ? 'smallModel' : 'fastModel', picked.modelId, vscode.ConfigurationTarget.Global);
    }
    vscode.window.showInformationMessage(`Studio Companion ${label} set to: ${picked.modelId || '(Auto / None)'}`);
  } catch (err) {
    vscode.window.showErrorMessage(`Could not fetch models: ${err instanceof Error ? err.message : String(err)}`);
  }
}
