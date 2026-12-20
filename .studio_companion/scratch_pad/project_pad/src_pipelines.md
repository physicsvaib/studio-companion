# Directory: src/pipelines

Intent: Holds 9 module(s) under `src/pipelines`. Read individual files only when editing them.

- **pipelineCheckpoint.ts** (32L) — Defines PipelineCheckpoint, readPipelineCheckpoint, writePipelineCheckpoint.
  - Exports: `PipelineCheckpoint`, `readPipelineCheckpoint`, `writePipelineCheckpoint`
  - Calls: `./pipelines`
- **pipelineInterfaces.ts** (39L) — Defines StageSandboxPolicy, PipelineStateTransition, PipelineStage, PipelineInfo.
  - Exports: `StageSandboxPolicy`, `PipelineStateTransition`, `PipelineStage`, `PipelineInfo`
- **pipelineParser.ts** (39L) — Defines parsePipelineFile.
  - Exports: `parsePipelineFile`
  - Calls: `./pipelineTypes`
- **pipelinePolicy.ts** (61L) — Defines mergeStageSandboxPolicy, checkStageSandboxPolicy.
  - Exports: `mergeStageSandboxPolicy`, `checkStageSandboxPolicy`
  - Calls: `../personas/personaPolicy`, `./pipelineTypes`
- **pipelineRunner.ts** (100L) — Defines runCustomPipeline.
  - Exports: `runCustomPipeline`
  - Calls: `../engine/modes/harness/harnessPad`, `../infra/storage/projectIndex`, `../infra/storage/projectPad`, `../infra/storage/scratchpad`, `./pipelineCheckpoint`, `./pipelineStageRunner`
- **pipelines.ts** (78L) — Defines getPipelinesDirPath, isPipelineFilePath, ensurePipelinesDir, listPipelines.
  - Exports: `getPipelinesDirPath`, `isPipelineFilePath`, `ensurePipelinesDir`, `listPipelines`, `getPipelineById`
  - Calls: `../core/logging/logger`, `../infra/storage/workspaceRoot`, `./pipelineParser`, `./pipelineTypes`
- **pipelineStageRunner.ts** (98L) — Defines PipelineHost, findStageByState, hasStageFailure, executePipelineStage.
  - Exports: `PipelineHost`, `findStageByState`, `hasStageFailure`, `executePipelineStage`
  - Calls: `../core/config/contextConfigTypes`, `../core/host/runtimeHost`, `../engine/loop/loop`, `../engine/loop/streamBatcher`, `../infra/llm/client`, `../infra/llm/types`
- **pipelineTypes.ts** (51L) — Defines PipelineStateMachine, PipelineDefinition, STARTER_PIPELINES.
  - Exports: `PipelineStateMachine`, `PipelineDefinition`, `STARTER_PIPELINES`
  - Calls: `./pipelineInterfaces`, `./starterStagePresets`
- **starterStagePresets.ts** (67L) — Defines TDD_STRICT_STAGES, SECURITY_AUDIT_STAGES, REVIEW_FIX_STAGES.
  - Exports: `TDD_STRICT_STAGES`, `SECURITY_AUDIT_STAGES`, `REVIEW_FIX_STAGES`
  - Calls: `./pipelineInterfaces`
