# Directory: src/engine/loop

Intent: Holds 9 module(s) under `src/engine/loop`. Read individual files only when editing them.

- **exploreGuard.ts** (85L) — Defines ExploreGuard, resolveStepReasoningEffort, formatLoopStatus.
  - Exports: `ExploreGuard`, `resolveStepReasoningEffort`, `formatLoopStatus`
  - Calls: `../../infra/llm/types`, `../../core/config/contextConfigTypes`, `../../core/logging/logger`
- **loop.ts** (99L) — Defines runAgentLoop.
  - Exports: `runAgentLoop`
  - Calls: `../../infra/llm/client`, `../../infra/llm/types`, `../../personas/personas`, `../../tools/diffProvider`, `../../tools/toolStepExecutor`, `../../tools/tools`
- **loopHelpers.ts** (81L) — Defines ExploreState, runSteerAwareStream, checkRedundantExploreCall, recordExploreCall.
  - Exports: `ExploreState`, `runSteerAwareStream`, `checkRedundantExploreCall`, `recordExploreCall`
  - Calls: `../../core/logging/logger`, `../../core/logging/tracer`, `../../infra/llm/types`, `../context/compactor`, `./loopStreamRetry`, `./loopTypes`
- **loopModeSync.ts** (34L) — Defines syncLiveModeInLoop.
  - Exports: `syncLiveModeInLoop`
  - Calls: `../../infra/llm/types`, `../../personas/personas`, `../../tools/tools`, `../context/systemPrompt`
- **loopSetup.ts** (96L) — Defines LoopSetup, initLoopSetup, pushToolMessage, abortUnfinishedToolCalls.
  - Exports: `LoopSetup`, `initLoopSetup`, `pushToolMessage`, `abortUnfinishedToolCalls`, `compactMidLoopIfNeeded`, `finalizeAgentLoop`
  - Calls: `../../core/config/contextConfig`, `../../core/config/contextConfigTypes`, `../../core/host/runtimeHost`, `../../core/logging/logger`, `../../infra/llm/client`, `../../infra/llm/types`
- **loopStreamRetry.ts** (69L) — Defines handleSteerOrDropError, buildStreamOnceRunner.
  - Exports: `handleSteerOrDropError`, `buildStreamOnceRunner`
  - Calls: `../../core/logging/logger`, `../../infra/llm/client`, `../../infra/llm/clientNetwork`, `../../infra/llm/types`, `../../tools/toolStepExecutor`, `../context/compactor`
- **loopTypes.ts** (89L) — Defines EscalationAttempt, EscalationInfo, AgentCallbacks, AgentLoopOptions.
  - Exports: `EscalationAttempt`, `EscalationInfo`, `AgentCallbacks`, `AgentLoopOptions`, `SteerStreamOptions`, `safeParseArgs`
  - Calls: `../../core/config/contextConfigTypes`, `../../infra/llm/client`, `../../infra/llm/types`, `../../tools/tools`
- **loopWrapSummary.ts** (53L) — Defines LoopWrapSummaryOptions, runLoopWrapSummary.
  - Exports: `LoopWrapSummaryOptions`, `runLoopWrapSummary`
  - Calls: `../../core/config/contextConfigTypes`, `../../core/logging/logger`, `../../core/logging/tracer`, `../../infra/llm/client`, `../../infra/llm/types`, `../../tools/toolStepExecutor`
- **streamBatcher.ts** (79L) — Defines StreamBatcher, createStreamBatcher.
  - Exports: `StreamBatcher`, `createStreamBatcher`
