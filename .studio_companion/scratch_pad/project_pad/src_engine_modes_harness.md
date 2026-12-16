# Directory: src/engine/modes/harness

Intent: Holds 3 module(s) under `src/engine/modes/harness`. Read individual files only when editing them.

- **harnessPad.ts** (156L) — Defines types and utilities for managing harness workflow files, stages, checkpoints, and directory operations.
  - Exports: `HarnessFile`, `HarnessStage`, `HarnessCheckpoint`, `HarnessTicket`, `getHarnessDirPath`, `ensureHarnessDir`
  - Calls: `../../../infra/storage/workspaceRoot`
- **harnessPrompts.ts** (72L) — Constructs specific system prompts for various Harness Mode personas including product manager, architect, and tester roles.
  - Exports: `buildPmPrompt`, `buildQaPlanPrompt`, `buildArchitectPrompt`, `buildDevTicketPrompt`, `buildTesterPrompt`
  - Calls: `./harnessPad`, `../../../core/permissions/fileLimitGuard`
- **harnessRunner.ts** (176L) — Orchestrates the full Harness workflow by initializing agents, managing state, and coordinating tool execution steps.
  - Exports: `HarnessHost`, `runHarnessWorkflow`
  - Calls: `../../../core/config/contextConfigTypes`, `../../../core/host/runtimeHost`, `../../../infra/llm/client`, `../../../infra/llm/types`, `../../../tools/diffProvider`, `../../../tools/tools`
