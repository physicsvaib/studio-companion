import type { ModelItem, VsCodeApi } from './types';

let lastSettings: Record<string, unknown> = {};
const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T | null;

const GRANULARITY_LABELS: Record<string, string> = { '1': 'Small & Fast', '2': 'Balanced', '3': 'Batch' };

function updateGranularityLabel(val: unknown): void {
  const lbl = el<HTMLSpanElement>('settingGranularityLabel');
  if (lbl) lbl.textContent = GRANULARITY_LABELS[String(val || '1')] || 'Small & Fast';
}

function populateModelSelect(select: HTMLSelectElement | null, models: ModelItem[], emptyLabel: string, selectedVal: string) {
  if (!select) return;
  select.innerHTML = '';
  const defOpt = document.createElement('option');
  defOpt.value = '';
  defOpt.textContent = emptyLabel;
  select.appendChild(defOpt);
  for (const m of models) {
    const opt = document.createElement('option');
    opt.value = m.id;
    opt.textContent = `${m.state === 'loaded' ? '● ' : '○ '}${m.id}`;
    select.appendChild(opt);
  }
  if (selectedVal && !models.some((m) => m.id === selectedVal)) {
    const custom = document.createElement('option');
    custom.value = selectedVal;
    custom.textContent = `${selectedVal} (saved)`;
    select.appendChild(custom);
  }
  select.value = selectedVal || '';
}

export function syncSettingsPanelModels(models: ModelItem[]): void {
  const fastVal = String(lastSettings.smallModel || '');
  populateModelSelect(el<HTMLSelectElement>('fastModelSelect'), models, '(Auto / Same as Main)', fastVal);
  populateModelSelect(el<HTMLSelectElement>('settingDefaultModel'), models, '(Auto / First Loaded)', String(lastSettings.defaultModel || ''));
  populateModelSelect(el<HTMLSelectElement>('settingSmallModel'), models, '(None / Same as Main)', fastVal);
}

export function applyUiSettings(settings: Record<string, unknown> | undefined): void {
  if (!settings) return;
  lastSettings = settings;
  const setVal = (id: string, val: unknown) => {
    const node = el<HTMLSelectElement | HTMLInputElement>(id);
    if (node && (typeof val === 'string' || typeof val === 'number')) node.value = String(val);
  };
  const setChk = (id: string, val: unknown) => {
    const chk = el<HTMLInputElement>(id);
    if (chk) chk.checked = Boolean(val);
  };
  setVal('fastModelSelect', settings.smallModel);
  setVal('settingProvider', settings.provider);
  setVal('settingBaseUrl', settings.baseUrl);
  setVal('settingDefaultModel', settings.defaultModel);
  setVal('settingSmallModel', settings.smallModel);
  setVal('settingRoutingStrategy', settings.routingStrategy);
  setVal('settingDefaultEffort', settings.defaultReasoningEffort);
  setVal('settingReasoningControl', settings.reasoningControl);
  setVal('settingTheme', settings.theme);
  setVal('settingDevelopmentGranularity', settings.developmentGranularity ?? 1);
  updateGranularityLabel(settings.developmentGranularity ?? 1);
  setVal('settingPerformanceProfile', settings.performanceProfile || 'medium');
  setVal('settingDefaultContextLimit', settings.defaultContextLimit);
  setVal('settingEvalBatchSize', settings.lmstudioLoadEvalBatchSize);
  setVal('settingMaxConcurrent', settings.lmstudioLoadMaxConcurrentPredictions);
  setVal('settingGpuOffload', settings.lmstudioLoadGpuOffload ?? '');
  setVal('settingCpuThreads', settings.lmstudioLoadCpuThreads ?? '');
  setChk('settingUnifiedKvCache', settings.lmstudioLoadUnifiedKvCache);
  setChk('settingEnableInlineAutocomplete', settings.enableInlineAutocomplete);
  setVal('settingAutocompleteDebounceMs', settings.autocompleteDebounceMs ?? 350);
  setVal('settingAutocompleteMaxTokens', settings.autocompleteMaxTokens ?? 64);
  setVal('settingAutocompleteContextLines', settings.autocompleteContextLines ?? 40);
  setVal('settingMaxAgentSteps', settings.maxAgentSteps);
  setVal('settingMaxToolRetries', settings.maxToolRetries);
  setVal('settingTemperature', settings.temperature);
  setVal('settingAutoCompact', settings.autoCompactThreshold);
  setVal('settingStreamBatchMs', settings.streamBatchIntervalMs);
  setVal('settingToolOutputMaxChars', settings.toolOutputMaxChars);
  setVal('settingStreamIdleTimeout', settings.streamIdleTimeoutSeconds);
  setVal('settingTerminalTimeout', settings.terminalTimeoutSeconds);
  setVal('settingRouterTimeoutMs', settings.llmRouterTimeoutMs);
  setVal('settingVerifyCommand', settings.verifyCommand);
  setChk('settingUseLlmRouter', settings.useLlmRouter);
}

export function initSettingsPanel(vscode: VsCodeApi): void {
  const pop = el<HTMLDivElement>('settingsPopover');
  const btn = el<HTMLButtonElement>('settingsBtn');
  const closeBtn = el<HTMLButtonElement>('closeSettingsBtn');
  if (btn && pop) btn.onclick = () => pop.classList.toggle('hidden');
  if (closeBtn && pop) closeBtn.onclick = () => pop.classList.add('hidden');

  const bindSelect = (id: string, key: string) => {
    const s = el<HTMLSelectElement>(id);
    if (s) s.onchange = () => vscode.postMessage({ type: 'updateSetting', key, value: s.value });
  };
  const bindNum = (id: string, key: string, min: number, max: number, isInt: boolean) => {
    const inp = el<HTMLInputElement>(id);
    if (!inp) return;
    inp.onchange = () => {
      const raw = Number(inp.value);
      if (!Number.isFinite(raw)) return;
      vscode.postMessage({ type: 'updateSetting', key, value: Math.min(max, Math.max(min, isInt ? Math.round(raw) : raw)) });
    };
  };
  const bindChk = (id: string, key: string) => {
    const chk = el<HTMLInputElement>(id);
    if (chk) chk.onchange = () => vscode.postMessage({ type: 'updateSetting', key, value: chk.checked });
  };

  bindSelect('fastModelSelect', 'smallModel');
  bindSelect('settingProvider', 'provider');
  bindSelect('settingDefaultModel', 'defaultModel');
  bindSelect('settingSmallModel', 'smallModel');
  bindSelect('settingRoutingStrategy', 'routingStrategy');
  bindSelect('settingDefaultEffort', 'defaultReasoningEffort');
  bindSelect('settingReasoningControl', 'reasoningControl');
  bindSelect('settingTheme', 'theme');
  bindSelect('settingPerformanceProfile', 'performanceProfile');
  bindNum('settingDefaultContextLimit', 'defaultContextLimit', 512, 131072, true);
  bindNum('settingEvalBatchSize', 'lmstudioLoadEvalBatchSize', 1, 4096, true);
  bindNum('settingMaxConcurrent', 'lmstudioLoadMaxConcurrentPredictions', 1, 16, true);
  bindNum('settingGpuOffload', 'lmstudioLoadGpuOffload', 0, 1, false);
  bindNum('settingCpuThreads', 'lmstudioLoadCpuThreads', 0, 128, true);
  bindNum('settingAutocompleteDebounceMs', 'autocompleteDebounceMs', 50, 2000, true);
  bindNum('settingAutocompleteMaxTokens', 'autocompleteMaxTokens', 16, 256, true);
  bindNum('settingAutocompleteContextLines', 'autocompleteContextLines', 10, 150, true);
  bindNum('settingMaxAgentSteps', 'maxAgentSteps', 1, 100, true);
  bindNum('settingMaxToolRetries', 'maxToolRetries', 1, 10, true);
  bindNum('settingTemperature', 'temperature', 0, 2, false);
  bindNum('settingAutoCompact', 'autoCompactThreshold', 0.3, 0.95, false);
  bindNum('settingStreamBatchMs', 'streamBatchIntervalMs', 0, 250, true);
  bindNum('settingToolOutputMaxChars', 'toolOutputMaxChars', 500, 20000, true);
  bindNum('settingStreamIdleTimeout', 'streamIdleTimeoutSeconds', 15, 1800, true);
  bindNum('settingTerminalTimeout', 'terminalTimeoutSeconds', 5, 600, true);
  bindNum('settingRouterTimeoutMs', 'llmRouterTimeoutMs', 500, 30000, true);
  bindChk('settingUnifiedKvCache', 'lmstudioLoadUnifiedKvCache');
  bindChk('settingEnableInlineAutocomplete', 'enableInlineAutocomplete');
  bindChk('settingUseLlmRouter', 'useLlmRouter');

  const gran = el<HTMLInputElement>('settingDevelopmentGranularity');
  if (gran) {
    gran.oninput = () => updateGranularityLabel(gran.value);
    gran.onchange = () => vscode.postMessage({ type: 'updateSetting', key: 'developmentGranularity', value: Math.min(3, Math.max(1, Math.round(Number(gran.value) || 1))) });
  }
  const urlInput = el<HTMLInputElement>('settingBaseUrl');
  if (urlInput) urlInput.onchange = () => vscode.postMessage({ type: 'updateSetting', key: 'baseUrl', value: urlInput.value.trim() || 'http://localhost:1234' });
  const verifyInput = el<HTMLInputElement>('settingVerifyCommand');
  if (verifyInput) verifyInput.onchange = () => vscode.postMessage({ type: 'updateSetting', key: 'verifyCommand', value: verifyInput.value.trim() });
}
