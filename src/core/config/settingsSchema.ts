export type SettingFieldKind = 'boolean' | 'integer' | 'number' | 'string' | 'select';

export interface SettingSchemaEntry {
  key: string;
  legacyAlias?: string;
  kind: SettingFieldKind;
  defaultValue: unknown;
  min?: number;
  max?: number;
  step?: number;
  isPerfPresetKey?: boolean;
  label: string;
  category: string;
}

export const SETTINGS_SCHEMA: SettingSchemaEntry[] = [
  { key: 'developmentGranularity', kind: 'integer', defaultValue: 1, min: 1, max: 3, step: 1, label: 'Step Granularity', category: 'Development & Granularity' },
  { key: 'maxFileLines', kind: 'integer', defaultValue: 100, min: 20, max: 2000, step: 10, label: 'Max File Lines', category: 'Development & Granularity' },
  { key: 'maxAgentSteps', kind: 'integer', defaultValue: 40, min: 1, max: 200, label: 'Max Loop Steps', category: 'Development & Granularity' },
  { key: 'maxToolRetries', kind: 'integer', defaultValue: 3, min: 1, max: 10, label: 'Max Tool Retries', category: 'Development & Granularity' },
  { key: 'temperature', kind: 'number', defaultValue: 0.2, min: 0, max: 2, step: 0.1, label: 'Temperature', category: 'Development & Granularity' },
  { key: 'verifyCommand', kind: 'string', defaultValue: '', label: 'Verify Command', category: 'Development & Granularity' },
  { key: 'qualityCheckMode', kind: 'select', defaultValue: 'combined', label: 'Quality Check Mode', category: 'Development & Granularity' },

  { key: 'performanceProfile', kind: 'select', defaultValue: 'medium', label: 'Performance Profile', category: 'Performance & Model Resources' },
  { key: 'defaultContextLimit', kind: 'integer', defaultValue: 8192, min: 512, step: 512, isPerfPresetKey: true, label: 'Context Limit', category: 'Performance & Model Resources' },
  { key: 'lmstudioLoadEvalBatchSize', kind: 'integer', defaultValue: 512, min: 1, step: 32, isPerfPresetKey: true, label: 'Eval Batch Size', category: 'Performance & Model Resources' },
  { key: 'lmstudioLoadMaxConcurrentPredictions', kind: 'integer', defaultValue: 1, min: 1, max: 16, isPerfPresetKey: true, label: 'Max Concurrent', category: 'Performance & Model Resources' },
  { key: 'lmstudioLoadGpuOffload', kind: 'number', defaultValue: null, min: 0, max: 1, step: 0.1, isPerfPresetKey: true, label: 'GPU Offload', category: 'Performance & Model Resources' },
  { key: 'lmstudioLoadCpuThreads', kind: 'integer', defaultValue: null, min: 0, max: 128, step: 1, isPerfPresetKey: true, label: 'CPU Threads', category: 'Performance & Model Resources' },
  { key: 'autoCompactThreshold', kind: 'number', defaultValue: 0.8, min: 0.3, max: 0.95, step: 0.05, isPerfPresetKey: true, label: 'Compact At', category: 'Performance & Model Resources' },
  { key: 'streamBatchIntervalMs', kind: 'integer', defaultValue: 16, min: 0, max: 250, step: 4, isPerfPresetKey: true, label: 'Batch Interval (ms)', category: 'Performance & Model Resources' },
  { key: 'toolOutputMaxChars', kind: 'integer', defaultValue: 4500, min: 500, max: 20000, step: 250, isPerfPresetKey: true, label: 'Tool Output Cap', category: 'Performance & Model Resources' },
  { key: 'streamIdleTimeoutSeconds', kind: 'integer', defaultValue: 180, min: 15, max: 1800, step: 15, label: 'Stream Idle (s)', category: 'Performance & Model Resources' },
  { key: 'lmstudioLoadUnifiedKvCache', kind: 'boolean', defaultValue: false, isPerfPresetKey: true, label: 'Unified KV Cache', category: 'Performance & Model Resources' },

  { key: 'enableInlineAutocomplete', kind: 'boolean', defaultValue: false, label: 'Enable Inline Autocomplete', category: 'Inline Autocomplete' },
  { key: 'autocompleteDebounceMs', kind: 'integer', defaultValue: 350, min: 50, max: 2000, step: 50, label: 'Debounce (ms)', category: 'Inline Autocomplete' },
  { key: 'autocompleteMaxTokens', kind: 'integer', defaultValue: 64, min: 16, max: 256, step: 8, label: 'Max Tokens', category: 'Inline Autocomplete' },
  { key: 'autocompleteContextLines', kind: 'integer', defaultValue: 40, min: 10, max: 150, step: 5, label: 'Context Lines', category: 'Inline Autocomplete' },

  { key: 'terminalTimeoutSeconds', kind: 'integer', defaultValue: 45, min: 5, max: 600, step: 5, label: 'Terminal (s)', category: 'Timeouts & Limits' },
  { key: 'llmRouterTimeoutMs', kind: 'integer', defaultValue: 2500, min: 500, max: 30000, step: 250, label: 'Router Timeout (ms)', category: 'Timeouts & Limits' },

  { key: 'provider', kind: 'select', defaultValue: 'auto', label: 'Provider', category: 'Models, Routing & Connection' },
  { key: 'baseUrl', kind: 'string', defaultValue: 'http://localhost:1234', label: 'Server URL', category: 'Models, Routing & Connection' },
  { key: 'defaultModel', kind: 'select', defaultValue: '', label: 'Default Model', category: 'Models, Routing & Connection' },
  { key: 'smallModel', legacyAlias: 'fastModel', kind: 'select', defaultValue: '', label: 'Small / Fast Model', category: 'Models, Routing & Connection' },
  { key: 'routingStrategy', kind: 'select', defaultValue: 'hybrid', label: 'Routing Strategy', category: 'Models, Routing & Connection' },
  { key: 'defaultReasoningEffort', kind: 'select', defaultValue: 'medium', label: 'Default Effort', category: 'Models, Routing & Connection' },
  { key: 'reasoningControl', kind: 'select', defaultValue: 'auto', label: 'Reasoning Control', category: 'Models, Routing & Connection' },
  { key: 'theme', kind: 'select', defaultValue: 'default', label: 'Theme', category: 'Models, Routing & Connection' },
  { key: 'useLlmRouter', kind: 'boolean', defaultValue: true, label: 'Use Small Model for LLM Router', category: 'Models, Routing & Connection' },
  { key: 'enableLoadingGame', kind: 'boolean', defaultValue: true, label: 'Project Pulse (Loading Companion)', category: 'Timeouts & Limits' },
  { key: 'loadingGameMode', kind: 'select', defaultValue: 'facts', label: 'Project Pulse Mode', category: 'Timeouts & Limits' },
  { key: 'webSearchProvider', kind: 'select', defaultValue: 'ddg', label: 'Web Search Provider', category: 'Timeouts & Limits' },
  { key: 'searxngUrl', kind: 'string', defaultValue: 'http://localhost:8080', label: 'SearXNG URL', category: 'Timeouts & Limits' },
];

export const SCHEMA_ALLOWED_KEYS = new Set(
  SETTINGS_SCHEMA.flatMap((s) => (s.legacyAlias ? [s.key, s.legacyAlias] : [s.key]))
);

export const SCHEMA_PERF_KEYS = new Set(
  SETTINGS_SCHEMA.filter((s) => s.isPerfPresetKey).map((s) => s.key)
);
