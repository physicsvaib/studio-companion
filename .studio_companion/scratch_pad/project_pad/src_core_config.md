# Directory: src/core/config

Intent: Holds 12 module(s) under `src/core/config`. Read individual files only when editing them.

- **binaryResolver.ts** (47L) — Defines execFileAsync, resolveBinaryPath, commandExists.
  - Exports: `execFileAsync`, `resolveBinaryPath`, `commandExists`
- **contextConfig.ts** (97L) — Defines getContextConfigPath, ensureContextConfigPath, readContextConfig, syncModelsInContextConfig.
  - Exports: `getContextConfigPath`, `ensureContextConfigPath`, `readContextConfig`, `syncModelsInContextConfig`, `resolveFastModel`
  - Calls: `../host/runtimeHost`, `./contextConfigLoader`, `./contextConfigTypes`
- **contextConfigLoader.ts** (95L) — Defines posInt, nonNegInt, pick, trimOrNull.
  - Exports: `posInt`, `nonNegInt`, `pick`, `trimOrNull`, `readHostDefaults`, `mergeParsedContextConfig`
  - Calls: `../host/runtimeHost`, `./contextConfigTypes`
- **contextConfigResolvers.ts** (69L) — Defines resolveClampedInt, resolveMaxAgentSteps, resolveMaxToolRetries, resolveDevelopmentGranularity.
  - Exports: `resolveClampedInt`, `resolveMaxAgentSteps`, `resolveMaxToolRetries`, `resolveDevelopmentGranularity`, `resolveMaxFileLines`, `resolveEffectiveContextLength`
  - Calls: `./contextConfigTypes`
- **contextConfigTypes.ts** (95L) — Defines RoutingStrategy, ReasoningEffort, ReasoningControlMode, DevelopmentGranularity.
  - Exports: `RoutingStrategy`, `ReasoningEffort`, `ReasoningControlMode`, `DevelopmentGranularity`, `RoutingConfig`, `LMStudioLoadDefaults`
  - Calls: `./contextConfigResolvers`
- **designRules.ts** (55L) — Defines DEFAULT_RULES_TEMPLATE, getRulesPath, ensureRulesFile, readRulesTextSync.
  - Exports: `DEFAULT_RULES_TEMPLATE`, `getRulesPath`, `ensureRulesFile`, `readRulesTextSync`
  - Calls: `../host/runtimeHost`, `../logging/logger`
- **guidanceGenerator.ts** (89L) — Defines generateGuidanceFromRuleset.
  - Exports: `generateGuidanceFromRuleset`
  - Calls: `../../infra/llm/client`, `../../infra/llm/types`, `../../infra/storage/scratchpad`, `../host/runtimeHost`, `../logging/logger`, `./designRules`
- **providerSync.ts** (30L) — Defines PROVIDER_DEFAULT_URLS, resolveBaseUrlForProviderChange, resolveProviderForUrlChange.
  - Exports: `PROVIDER_DEFAULT_URLS`, `resolveBaseUrlForProviderChange`, `resolveProviderForUrlChange`
- **ruleset.ts** (82L) — Defines DEFAULT_RULESET_TEMPLATE, getRulesetPath, ensureRulesetFile, readRulesetTextSync.
  - Exports: `DEFAULT_RULESET_TEMPLATE`, `getRulesetPath`, `ensureRulesetFile`, `readRulesetTextSync`, `clearGuidanceCache`, `readGuidanceTextSync`
  - Calls: `../../infra/storage/scratchpad`, `../host/runtimeHost`, `../logging/logger`, `./guidanceGenerator`, `../permissions/fileLimitGuard`, `./designRules`
- **settingsSchema.ts** (66L) — Defines SettingFieldKind, SettingSchemaEntry, SETTINGS_SCHEMA, SCHEMA_ALLOWED_KEYS.
  - Exports: `SettingFieldKind`, `SettingSchemaEntry`, `SETTINGS_SCHEMA`, `SCHEMA_ALLOWED_KEYS`, `SCHEMA_PERF_KEYS`
- **sttConfig.ts** (87L) — Defines SttConfig, DEFAULT_STT_CONFIG, readSttConfig, ensureSttConfig.
  - Exports: `SttConfig`, `DEFAULT_STT_CONFIG`, `readSttConfig`, `ensureSttConfig`
  - Calls: `../host/runtimeHost`, `../logging/logger`, `./binaryResolver`
- **themeConfig.ts** (89L) — Defines AVAILABLE_THEMES, ThemeName, ThemeConfig, DEFAULT_FONT_FAMILY.
  - Exports: `AVAILABLE_THEMES`, `ThemeName`, `ThemeConfig`, `DEFAULT_FONT_FAMILY`, `DEFAULT_THEME_CONFIG`, `getThemeConfigPath`
  - Calls: `../host/runtimeHost`, `../logging/logger`
