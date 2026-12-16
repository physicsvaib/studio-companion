# Directory: src/pipelines

Intent: Holds 4 module(s) under `src/pipelines`. Read individual files only when editing them.

- **pipelinePolicy.ts** (61L) — Merges and validates sandbox policies for pipeline stages by defining allowed and mutating tool sets.
  - Exports: `mergeStageSandboxPolicy`, `checkStageSandboxPolicy`
  - Calls: `../personas/personaPolicy`, `./pipelineTypes`
- **pipelineRunner.ts** (172L) — Manages pipeline execution, checkpointing, and runtime host integration for custom agent workflows.
  - Exports: `PipelineHost`, `PipelineCheckpoint`, `readPipelineCheckpoint`, `runCustomPipeline`
  - Calls: `../infra/storage/projectPad`, `../infra/storage/projectIndex`, `../core/config/contextConfigTypes`, `../core/host/runtimeHost`, `../infra/llm/client`, `../infra/llm/types`
- **pipelines.ts** (104L) — Manages pipeline directory paths, validates file locations, ensures directory existence, and lists available pipelines.
  - Exports: `getPipelinesDirPath`, `isPipelineFilePath`, `ensurePipelinesDir`, `listPipelines`, `getPipelineById`
  - Calls: `../core/logging/logger`, `./pipelineTypes`, `../infra/storage/workspaceRoot`
- **pipelineTypes.ts** (161L) — Defines TypeScript interfaces for pipeline stages, sandbox policies, state machines, and starter pipeline configurations.
  - Exports: `StageSandboxPolicy`, `PipelineStateTransition`, `PipelineStateMachine`, `PipelineStage`, `PipelineDefinition`, `PipelineInfo`
