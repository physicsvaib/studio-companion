import * as vscode from 'vscode';
import { normalizeThemeName, writeThemeSelection } from '../../core/config/themeConfig';
import { SCHEMA_ALLOWED_KEYS, SCHEMA_PERF_KEYS } from '../../core/config/settingsSchema';
import { resolveBaseUrlForProviderChange, resolveProviderForUrlChange } from '../../core/config/providerSync';
import { LoadingGameMode, PERF_PRESETS, PerformanceProfile, UiSettingsPayload, pickModelForSetting } from './settingsPayload';

export { LoadingGameMode, PerformanceProfile, UiSettingsPayload, pickModelForSetting } from './settingsPayload';

const PERF_KEYS = SCHEMA_PERF_KEYS;
const ALLOWED_KEYS = SCHEMA_ALLOWED_KEYS;

export function readUiSettingsPayload(): UiSettingsPayload {
  const cfg = vscode.workspace.getConfiguration('studioCompanion');
  const rawProf = cfg.get<string>('performanceProfile') || 'medium';
  const performanceProfile: PerformanceProfile =
    rawProf === 'low' || rawProf === 'medium' || rawProf === 'high' || rawProf === 'custom' ? rawProf : 'medium';
  const rawPulse = cfg.get<string>('loadingGameMode') || 'facts';
  const loadingGameMode: LoadingGameMode = rawPulse === 'interactive' || rawPulse === 'insights' ? rawPulse : 'facts';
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
    enableLoadingGame: cfg.get<boolean>('enableLoadingGame') ?? true,
    loadingGameMode,
    webSearchProvider: cfg.get<string>('webSearchProvider') || 'ddg',
    searxngUrl: cfg.get<string>('searxngUrl') || 'http://localhost:8080',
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
    for (const [pk, pv] of Object.entries(preset)) await cfg.update(pk, pv, vscode.ConfigurationTarget.Global);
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
