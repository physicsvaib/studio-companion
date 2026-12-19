import type { ModelItem, VsCodeApi } from './types';

export const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T | null;

const GRANULARITY_LABELS: Record<string, string> = { '1': 'Small & Fast', '2': 'Balanced', '3': 'Batch' };

const NUM_BINDINGS: Array<[string, string, number, number, boolean]> = [
  ['settingDefaultContextLimit', 'defaultContextLimit', 512, 131072, true],
  ['settingEvalBatchSize', 'lmstudioLoadEvalBatchSize', 1, 4096, true],
  ['settingMaxConcurrent', 'lmstudioLoadMaxConcurrentPredictions', 1, 16, true],
  ['settingGpuOffload', 'lmstudioLoadGpuOffload', 0, 1, false],
  ['settingCpuThreads', 'lmstudioLoadCpuThreads', 0, 128, true],
  ['settingAutocompleteDebounceMs', 'autocompleteDebounceMs', 50, 2000, true],
  ['settingAutocompleteMaxTokens', 'autocompleteMaxTokens', 16, 256, true],
  ['settingAutocompleteContextLines', 'autocompleteContextLines', 10, 150, true],
  ['settingMaxFileLines', 'maxFileLines', 20, 2000, true],
  ['settingMaxAgentSteps', 'maxAgentSteps', 1, 200, true],
  ['settingMaxToolRetries', 'maxToolRetries', 1, 10, true],
  ['settingTemperature', 'temperature', 0, 2, false],
  ['settingAutoCompact', 'autoCompactThreshold', 0.3, 0.95, false],
  ['settingStreamBatchMs', 'streamBatchIntervalMs', 0, 250, true],
  ['settingToolOutputMaxChars', 'toolOutputMaxChars', 500, 20000, true],
  ['settingStreamIdleTimeout', 'streamIdleTimeoutSeconds', 15, 1800, true],
  ['settingTerminalTimeout', 'terminalTimeoutSeconds', 5, 600, true],
  ['settingRouterTimeoutMs', 'llmRouterTimeoutMs', 500, 30000, true],
];

export function updateGranularityLabel(val: unknown): void {
  const lbl = el<HTMLSpanElement>('settingGranularityLabel');
  if (lbl) lbl.textContent = GRANULARITY_LABELS[String(val || '1')] || 'Small & Fast';
}

export function populateModelSelect(
  select: HTMLSelectElement | null,
  models: ModelItem[],
  emptyLabel: string,
  selectedVal: string
): void {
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

export function bindSelect(vscode: VsCodeApi, id: string, key: string): void {
  const s = el<HTMLSelectElement>(id);
  if (s) s.onchange = () => vscode.postMessage({ type: 'updateSetting', key, value: s.value });
}

export function bindAllNumbers(vscode: VsCodeApi): void {
  for (const [id, key, min, max, isInt] of NUM_BINDINGS) {
    const inp = el<HTMLInputElement>(id);
    if (!inp) continue;
    inp.onchange = () => {
      const raw = Number(inp.value);
      if (!Number.isFinite(raw)) return;
      vscode.postMessage({ type: 'updateSetting', key, value: Math.min(max, Math.max(min, isInt ? Math.round(raw) : raw)) });
    };
  }
}

export function bindChk(vscode: VsCodeApi, id: string, key: string): void {
  const chk = el<HTMLInputElement>(id);
  if (chk) chk.onchange = () => vscode.postMessage({ type: 'updateSetting', key, value: chk.checked });
}
