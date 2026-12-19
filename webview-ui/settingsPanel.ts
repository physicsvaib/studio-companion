import { bindAllNumbers, bindChk, bindSelect, el, populateModelSelect, updateGranularityLabel } from './settingsBindings';
import type { ModelItem, VsCodeApi } from './types';

let lastSettings: Record<string, unknown> = {};

const VALUE_FIELDS: Array<[string, string, unknown?]> = [
  ['settingProvider', 'provider'],
  ['settingBaseUrl', 'baseUrl'],
  ['settingDefaultModel', 'defaultModel'],
  ['settingSmallModel', 'smallModel'],
  ['settingRoutingStrategy', 'routingStrategy'],
  ['settingDefaultEffort', 'defaultReasoningEffort'],
  ['settingReasoningControl', 'reasoningControl'],
  ['settingTheme', 'theme'],
  ['settingLoadingGameMode', 'loadingGameMode', 'facts'],
  ['settingWebSearchProvider', 'webSearchProvider', 'ddg'],
  ['settingSearxngUrl', 'searxngUrl', 'http://localhost:8080'],
  ['settingDevelopmentGranularity', 'developmentGranularity', 1],
  ['settingPerformanceProfile', 'performanceProfile', 'medium'],
  ['settingDefaultContextLimit', 'defaultContextLimit'],
  ['settingEvalBatchSize', 'lmstudioLoadEvalBatchSize'],
  ['settingMaxConcurrent', 'lmstudioLoadMaxConcurrentPredictions'],
  ['settingGpuOffload', 'lmstudioLoadGpuOffload', ''],
  ['settingCpuThreads', 'lmstudioLoadCpuThreads', ''],
  ['settingAutocompleteDebounceMs', 'autocompleteDebounceMs', 350],
  ['settingAutocompleteMaxTokens', 'autocompleteMaxTokens', 64],
  ['settingAutocompleteContextLines', 'autocompleteContextLines', 40],
  ['settingMaxFileLines', 'maxFileLines', 100],
  ['settingMaxAgentSteps', 'maxAgentSteps'],
  ['settingMaxToolRetries', 'maxToolRetries'],
  ['settingTemperature', 'temperature'],
  ['settingAutoCompact', 'autoCompactThreshold'],
  ['settingStreamBatchMs', 'streamBatchIntervalMs'],
  ['settingToolOutputMaxChars', 'toolOutputMaxChars'],
  ['settingStreamIdleTimeout', 'streamIdleTimeoutSeconds'],
  ['settingTerminalTimeout', 'terminalTimeoutSeconds'],
  ['settingRouterTimeoutMs', 'llmRouterTimeoutMs'],
  ['settingVerifyCommand', 'verifyCommand'],
];

const CHECK_FIELDS: Array<[string, string]> = [
  ['settingUnifiedKvCache', 'lmstudioLoadUnifiedKvCache'],
  ['settingEnableInlineAutocomplete', 'enableInlineAutocomplete'],
  ['settingUseLlmRouter', 'useLlmRouter'],
  ['settingEnableLoadingGame', 'enableLoadingGame'],
];

export function syncSettingsPanelModels(models: ModelItem[]): void {
  const fastVal = String(lastSettings.smallModel || '');
  populateModelSelect(el<HTMLSelectElement>('settingDefaultModel'), models, '(Auto / First Loaded)', String(lastSettings.defaultModel || ''));
  populateModelSelect(el<HTMLSelectElement>('settingSmallModel'), models, '(None / Same as Main)', fastVal);
}

export function applyUiSettings(settings: Record<string, unknown> | undefined): void {
  if (!settings) return;
  lastSettings = settings;
  for (const [id, key, fallback] of VALUE_FIELDS) {
    const val = fallback !== undefined ? (settings[key] ?? fallback) : settings[key];
    const node = el<HTMLSelectElement | HTMLInputElement>(id);
    if (node && (typeof val === 'string' || typeof val === 'number')) node.value = String(val);
  }
  for (const [id, key] of CHECK_FIELDS) {
    const chk = el<HTMLInputElement>(id);
    if (chk) chk.checked = Boolean(settings[key]);
  }
  updateGranularityLabel(settings.developmentGranularity ?? 1);
}

export function initSettingsPanel(vscode: VsCodeApi): void {
  const pop = el<HTMLDivElement>('settingsPopover');
  const btn = el<HTMLButtonElement>('settingsBtn');
  const closeBtn = el<HTMLButtonElement>('closeSettingsBtn');
  if (btn && pop) btn.onclick = () => pop.classList.toggle('hidden');
  if (closeBtn && pop) closeBtn.onclick = () => pop.classList.add('hidden');
  for (const id of ['settingProvider', 'settingDefaultModel', 'settingSmallModel', 'settingRoutingStrategy', 'settingDefaultEffort', 'settingReasoningControl', 'settingTheme', 'settingLoadingGameMode', 'settingWebSearchProvider', 'settingPerformanceProfile']) {
    const entry = VALUE_FIELDS.find(([fid]) => fid === id);
    if (entry) bindSelect(vscode, id, entry[1]);
  }
  bindAllNumbers(vscode);
  for (const [id, key] of CHECK_FIELDS) bindChk(vscode, id, key);
  const gran = el<HTMLInputElement>('settingDevelopmentGranularity');
  if (gran) {
    gran.oninput = () => updateGranularityLabel(gran.value);
    gran.onchange = () => vscode.postMessage({ type: 'updateSetting', key: 'developmentGranularity', value: Math.min(3, Math.max(1, Math.round(Number(gran.value) || 1))) });
  }
  const urlInput = el<HTMLInputElement>('settingBaseUrl');
  if (urlInput) urlInput.onchange = () => vscode.postMessage({ type: 'updateSetting', key: 'baseUrl', value: urlInput.value.trim() || 'http://localhost:1234' });
  const verifyInput = el<HTMLInputElement>('settingVerifyCommand');
  if (verifyInput) verifyInput.onchange = () => vscode.postMessage({ type: 'updateSetting', key: 'verifyCommand', value: verifyInput.value.trim() });
  const sxUrl = el<HTMLInputElement>('settingSearxngUrl');
  if (sxUrl) sxUrl.onchange = () => vscode.postMessage({ type: 'updateSetting', key: 'searxngUrl', value: sxUrl.value.trim() || 'http://localhost:8080' });
}
