# Directory: src/ui/controllers (part2)

Intent: Holds 3 module(s) under `src/ui/controllers`. Read individual files only when editing them.

- **turnContextBuilder.ts** (92L) — Defines assembleTurnContextBlocks, createDoubtWaiter, compactHistoryIfNearLimit, emitTurnLoadingPulse.
  - Exports: `assembleTurnContextBlocks`, `createDoubtWaiter`, `compactHistoryIfNearLimit`, `emitTurnLoadingPulse`, `runMethodologyDiscovery`
  - Calls: `../../infra/llm/types`, `../../engine/context/context`, `../../engine/context/compactor`, `../../engine/loop/loop`, `../../engine/context/loadingCompanionLlm`, `../../engine/context/smartMentions`
- **turnSetup.ts** (47L) — Defines buildRecentChatDigest, runMethodologyDiscoveryStep.
  - Exports: `buildRecentChatDigest`, `runMethodologyDiscoveryStep`
  - Calls: `../../infra/llm/client`, `../../infra/llm/types`, `../../engine/routing/methodology`, `../workspace/projectSetup`, `../workspace/targetFolderPicker`
- **userMessagePipeline.ts** (101L) — Defines UserMessagePipelineState, runUserMessagePipeline.
  - Exports: `UserMessagePipelineState`, `runUserMessagePipeline`
  - Calls: `../../infra/llm/types`, `../../engine/routing/intentRouter`, `../../engine/routing/intentClarifier`, `../../engine/routing/taskDecomposer`, `../../personas/personas`, `../../engine/context/groundingPack`
