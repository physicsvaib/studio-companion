# Directory: src/core/config

Intent: Holds 7 module(s) under `src/core/config`. Read individual files only when editing them.

- **contextConfig.ts** (167L) — Manages context configuration paths, reads settings, syncs models, and resolves fast model parameters.
  - Exports: `getContextConfigPath`, `ensureContextConfigPath`, `readContextConfig`, `syncModelsInContextConfig`, `resolveFastModel`
  - Calls: `../host/runtimeHost`, `./contextConfigTypes`
- **contextConfigTypes.ts** (128L) — Defines TypeScript types for routing strategies, reasoning efforts, development granularity, and configuration interfaces.
  - Exports: `RoutingStrategy`, `ReasoningEffort`, `ReasoningControlMode`, `DevelopmentGranularity`, `RoutingConfig`, `LMStudioLoadDefaults`
- **providerSync.ts** (30L) — Provides default URLs for LLM providers and resolves base URLs or provider names based on URL changes.
  - Exports: `PROVIDER_DEFAULT_URLS`, `resolveBaseUrlForProviderChange`, `resolveProviderForUrlChange`
- **ruleset.ts** (147L) — Handles ruleset file management, reading guidance text, generating guidance from rulesets, and checking existence.
  - Exports: `DEFAULT_RULESET_TEMPLATE`, `getRulesetPath`, `ensureRulesetFile`, `readRulesetTextSync`, `readGuidanceTextSync`, `generateGuidanceFromRuleset`
  - Calls: `../../infra/llm/client`, `../../infra/llm/types`, `../host/runtimeHost`, `../logging/logger`, `../../infra/storage/scratchpad`, `../permissions/fileLimitGuard`
- **settingsSchema.ts** (62L) — Defines the schema for application settings including field kinds, entries, allowed keys, and performance presets.
  - Exports: `SettingFieldKind`, `SettingSchemaEntry`, `SETTINGS_SCHEMA`, `SCHEMA_ALLOWED_KEYS`, `SCHEMA_PERF_KEYS`
- **sttConfig.ts** (110L) — Manages Speech-to-Text configuration including binary paths, HTTP endpoints, and model settings.
  - Exports: `execFileAsync`, `SttConfig`, `DEFAULT_STT_CONFIG`, `resolveBinaryPath`, `commandExists`, `readSttConfig`
  - Calls: `../host/runtimeHost`, `../logging/logger`
- **themeConfig.ts** (89L) — Handles theme definitions, font families, and visual customization options for the editor interface.
  - Exports: `AVAILABLE_THEMES`, `ThemeName`, `ThemeConfig`, `DEFAULT_FONT_FAMILY`, `DEFAULT_THEME_CONFIG`, `getThemeConfigPath`
  - Calls: `../host/runtimeHost`, `../logging/logger`
