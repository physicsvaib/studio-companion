# Directory: src/engine/routing

Intent: Holds 12 module(s) under `src/engine/routing`. Read individual files only when editing them.

- **intentClarifier.ts** (95L) — Defines buildIntentClarificationDoubt, clarifyIntentIfNeeded.
  - Exports: `buildIntentClarificationDoubt`, `clarifyIntentIfNeeded`
  - Calls: `../../infra/llm/client`, `../../infra/llm/types`, `./intentClarifyRules`
- **intentClarifyRules.ts** (43L) — Defines needsIntentClarification, parseClarifyJson.
  - Exports: `needsIntentClarification`, `parseClarifyJson`
- **intentDeviation.ts** (85L) — Defines DeviationCheckResult, hasDeviationSignal, extractLastUserIntent, detectIntentDeviation.
  - Exports: `DeviationCheckResult`, `hasDeviationSignal`, `extractLastUserIntent`, `detectIntentDeviation`
  - Calls: `../../infra/llm/client`, `../../infra/llm/types`
- **intentRouter.ts** (99L) — Defines resolveTurnRoute.
  - Exports: `resolveTurnRoute`
  - Calls: `../../core/config/contextConfigTypes`, `../../infra/llm/client`, `../../infra/llm/types`, `./preprocess`, `./routeDecision`
- **methodology.ts** (98L) — Defines runMethodologyDiscovery, saveDiscoveryToScratchpad.
  - Exports: `runMethodologyDiscovery`, `saveDiscoveryToScratchpad`
  - Calls: `../../infra/llm/client`, `../../infra/llm/types`, `../context/context`, `../../infra/storage/scratchpad`, `./methodologyDefaults`
- **methodologyDefaults.ts** (65L) — Defines parseDoubtJson, defaultDoubtFor.
  - Exports: `parseDoubtJson`, `defaultDoubtFor`
  - Calls: `../../infra/llm/types`, `./methodologyPrompts`
- **methodologyPrompts.ts** (47L) — Defines getMethodologyLabel, getMethodologyPromptNote.
  - Exports: `getMethodologyLabel`, `getMethodologyPromptNote`
  - Calls: `../../infra/llm/types`
- **preprocess.ts** (91L) — Defines UserIntent, PreprocessResult, classifyUserIntent.
  - Exports: `UserIntent`, `PreprocessResult`, `classifyUserIntent`
  - Calls: `./queryExpanderRules`
- **queryExpander.ts** (76L) — Defines ExpandQueryOptions, expandAndClarifyQuery.
  - Exports: `ExpandQueryOptions`, `expandAndClarifyQuery`
  - Calls: `../../infra/llm/client`, `../../infra/llm/types`, `./queryExpanderRules`
- **queryExpanderRules.ts** (64L) — Defines MAX_CLARIFY_QUESTIONS, needsQueryExpansion, ExpansionParseResult, parseExpansionJson.
  - Exports: `MAX_CLARIFY_QUESTIONS`, `needsQueryExpansion`, `ExpansionParseResult`, `parseExpansionJson`
- **routeDecision.ts** (66L) — Defines RouteTier, RouteDecision, buildRouteDecision.
  - Exports: `RouteTier`, `RouteDecision`, `buildRouteDecision`
  - Calls: `../../core/config/contextConfigTypes`, `../../infra/llm/types`, `./preprocess`
- **taskDecomposer.ts** (96L) — Defines DecomposeResult, parseDecomposeJson, parseRequestedStepCount, decomposeOrClarify.
  - Exports: `DecomposeResult`, `parseDecomposeJson`, `parseRequestedStepCount`, `decomposeOrClarify`
  - Calls: `../../infra/llm/types`, `./queryExpander`
