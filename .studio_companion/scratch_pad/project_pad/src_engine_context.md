# Directory: src/engine/context

Intent: Holds 11 module(s) under `src/engine/context`. Read individual files only when editing them.

- **compactor.ts** (86L) — Defines estimateHistoryTokens, compactConversation, emergencyTrimHistory, compactOrTrimInPlace.
  - Exports: `estimateHistoryTokens`, `compactConversation`, `emergencyTrimHistory`, `compactOrTrimInPlace`
  - Calls: `../../core/config/contextConfig`, `../../infra/llm/client`, `../../infra/llm/types`, `./compactorParser`, `./compactorScratchpad`, `./context`
- **compactorParser.ts** (68L) — Defines CompactionEntities, CompactionResult, parseCompactionJson.
  - Exports: `CompactionEntities`, `CompactionResult`, `parseCompactionJson`
- **compactorScratchpad.ts** (84L) — Defines CompactionScratchRef, loadCompactionScratchRef, buildCompactionMessages, persistCompactionScratchpad.
  - Exports: `CompactionScratchRef`, `loadCompactionScratchRef`, `buildCompactionMessages`, `persistCompactionScratchpad`, `buildCompactionAnchor`
  - Calls: `../../core/logging/logger`, `../../infra/llm/types`, `../../infra/storage/scratchpad`, `./compactorParser`
- **context.ts** (34L) — Defines ActiveSelection, AttachedFileInfo, estimateTextTokens, getWorkspaceSummary.
  - Exports: `ActiveSelection`, `AttachedFileInfo`, `estimateTextTokens`, `getWorkspaceSummary`
  - Calls: `../../core/host/runtimeHost`
- **groundingPack.ts** (80L) — Defines buildGroundingPack.
  - Exports: `buildGroundingPack`
  - Calls: `../../core/host/runtimeHost`, `../../infra/storage/projectIndex`, `../routing/preprocess`, `../../core/permissions/secretGuard`
- **loadingCompanion.ts** (97L) — Defines ProjectFact, ProjectQuizItem, LoadingCompanionPack, collectProjectSnapshot.
  - Exports: `ProjectFact`, `ProjectQuizItem`, `LoadingCompanionPack`, `collectProjectSnapshot`, `buildLocalLoadingPack`
  - Calls: `../../infra/storage/workspaceRoot`, `./loadingCompanionFiles`
- **loadingCompanionFiles.ts** (101L) — Defines SampledSourceFile, ProjectInsight, extractFileSymbols, sampleRandomSourceFiles.
  - Exports: `SampledSourceFile`, `ProjectInsight`, `extractFileSymbols`, `sampleRandomSourceFiles`, `inferPattern`, `buildLocalInsights`
- **loadingCompanionLlm.ts** (98L) — Defines clearLoadingCompanionCache, buildFreshLocalLoadingPack, getOrGenerateLoadingPack.
  - Exports: `clearLoadingCompanionCache`, `buildFreshLocalLoadingPack`, `getOrGenerateLoadingPack`
  - Calls: `../../infra/llm/client`, `./loadingCompanion`, `./loadingCompanionFiles`
- **smartMentions.ts** (43L) — Defines resolveSmartMentions.
  - Exports: `resolveSmartMentions`
  - Calls: `../../core/host/runtimeHost`, `../../infra/storage/workspaceRoot`, `../../tools/terminalExec`
- **systemPrompt.ts** (98L) — Defines buildSystemPrompt.
  - Exports: `buildSystemPrompt`
  - Calls: `../../core/config/contextConfigTypes`, `../../core/config/ruleset`, `../../core/permissions/fileLimitGuard`, `../../infra/llm/types`, `../../infra/storage/projectPad`, `../../personas/personaPolicy`
- **systemPromptContext.ts** (69L) — Defines readRecentScratchDigest, readCompletedRecordDigest, readCustomSystemInstructions.
  - Exports: `readRecentScratchDigest`, `readCompletedRecordDigest`, `readCustomSystemInstructions`
  - Calls: `../../core/host/runtimeHost`, `../../core/logging/logger`
