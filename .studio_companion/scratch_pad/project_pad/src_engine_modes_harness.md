# Directory: src/engine/modes/harness

Intent: Holds 10 module(s) under `src/engine/modes/harness`. Read individual files only when editing them.

- **harnessPad.ts** (97L) — Defines HarnessFile, HarnessStage, HarnessCheckpoint, getHarnessDirPath.
  - Exports: `HarnessFile`, `HarnessStage`, `HarnessCheckpoint`, `getHarnessDirPath`, `ensureHarnessDir`, `writeHarnessFile`
  - Calls: `../../../infra/storage/workspaceRoot`, `./harnessTickets`
- **harnessPlanning.ts** (93L) — Defines RunStageFn, SaveCpFn, runHarnessPlanningStages.
  - Exports: `RunStageFn`, `SaveCpFn`, `runHarnessPlanningStages`
  - Calls: `./harnessPad`, `./harnessPrompts`, `./harnessSegments`, `./harnessStageHost`
- **harnessPrompts.ts** (87L) — Defines buildPmPrompt, buildArchitectPrompt, buildDevTicketPrompt, buildTesterPrompt.
  - Exports: `buildPmPrompt`, `buildArchitectPrompt`, `buildDevTicketPrompt`, `buildTesterPrompt`, `buildSegmentRescuePrompt`
  - Calls: `./harnessPad`, `./harnessSegments`, `../../../core/permissions/fileLimitGuard`, `./harnessQaPrompts`
- **harnessQaPrompts.ts** (25L) — Defines buildQaPlanPrompt, buildQaSegmentPrompt.
  - Exports: `buildQaPlanPrompt`, `buildQaSegmentPrompt`
- **harnessRunner.ts** (80L) — Defines runHarnessWorkflow.
  - Exports: `runHarnessWorkflow`
  - Calls: `../../../core/config/contextConfigTypes`, `../../../core/host/runtimeHost`, `../../../infra/llm/types`, `../../../tools/tools`, `../../../infra/storage/projectPad`, `../../../infra/storage/projectIndex`
- **harnessSegmentDeps.ts** (57L) — Defines SegmentLoopDeps, runSegmentDevVerifyIter.
  - Exports: `SegmentLoopDeps`, `runSegmentDevVerifyIter`
  - Calls: `../../../tools/tools`, `./harnessPad`, `./harnessPrompts`, `./harnessSegments`
- **harnessSegmentLoop.ts** (97L) — Defines runHarnessSegmentsLoop.
  - Exports: `runHarnessSegmentsLoop`
  - Calls: `../../../tools/tools`, `../../../infra/storage/scratchpad`, `./harnessPad`, `./harnessPrompts`, `./harnessSegments`, `./harnessSegmentDeps`
- **harnessSegments.ts** (90L) — Defines HarnessSegment, HarnessSegmentPlan, parseHarnessSegments.
  - Exports: `HarnessSegment`, `HarnessSegmentPlan`, `parseHarnessSegments`
  - Calls: `./harnessPad`
- **harnessStageHost.ts** (53L) — Defines HarnessHost, emitHarnessStage, createHarnessCallbacks.
  - Exports: `HarnessHost`, `emitHarnessStage`, `createHarnessCallbacks`
  - Calls: `../../../infra/llm/client`, `../../../infra/llm/types`, `../../../tools/diffProvider`, `../../../tools/tools`, `../../loop/loop`, `../../../core/logging/logger`
- **harnessTickets.ts** (72L) — Defines HarnessTicket, normalizeDevTicket, parseHarnessDevTickets, didTesterReportFailure.
  - Exports: `HarnessTicket`, `normalizeDevTicket`, `parseHarnessDevTickets`, `didTesterReportFailure`, `pickFixTicket`, `parseHarnessTesterIds`
