# Directory: src/engine/loop

Intent: Holds 4 module(s) under `src/engine/loop`. Read individual files only when editing them.

- **exploreGuard.ts** (85L) — Implements an explore guard class to track read/mutation steps and restrict access to specific tools during exploration phases.
  - Exports: `ExploreGuard`, `resolveStepReasoningEffort`, `formatLoopStatus`
  - Calls: `../../infra/llm/types`, `../../core/config/contextConfigTypes`, `../../core/logging/logger`
- **loop.ts** (180L) — Orchestrates the agent execution loop, managing steps, tool calls, and conversation compaction.
  - Exports: `AgentCallbacks`, `AgentLoopOptions`, `runAgentLoop`
  - Calls: `../../core/host/runtimeHost`, `../../infra/llm/client`, `../../infra/llm/types`, `../context/compactor`, `../../core/config/contextConfig`, `../../core/config/contextConfigTypes`
- **loopHelpers.ts** (170L) — Defines escalation interfaces and exports utilities for safe argument parsing, stream handling, and redundant call detection.
  - Exports: `EscalationAttempt`, `EscalationInfo`, `safeParseArgs`, `parseToolArgsWithError`, `runSteerAwareStream`, `runLoopWrapSummary`
  - Calls: `../../infra/llm/client`, `../../infra/llm/types`, `../../core/config/contextConfigTypes`, `../../tools/toolStepExecutor`, `../../core/logging/tracer`, `../../core/logging/logger`
- **streamBatcher.ts** (79L) — Batches streaming tokens and reasoning deltas into configurable intervals to optimize output posting performance.
  - Exports: `StreamBatcher`, `createStreamBatcher`
