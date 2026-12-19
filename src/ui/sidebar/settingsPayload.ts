import * as vscode from 'vscode';

export type PerformanceProfile = 'low' | 'medium' | 'high' | 'custom';
export type LoadingGameMode = 'facts' | 'interactive' | 'insights';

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
  enableLoadingGame: boolean;
  loadingGameMode: LoadingGameMode;
  webSearchProvider: string;
  searxngUrl: string;
}

export const PERF_PRESETS: Record<'low' | 'medium' | 'high', Record<string, unknown>> = {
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
