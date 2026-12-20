# Directory: src/engine/modes/auto

Intent: Holds 7 module(s) under `src/engine/modes/auto`. Read individual files only when editing them.

- **autoCommandStep.ts** (62L) — Defines runAutoCommandStep.
  - Exports: `runAutoCommandStep`
  - Calls: `../../../infra/llm/client`, `../../../tools/terminalExec`, `./autoSteps`, `./taskLedger`
- **autoStateMachine.ts** (101L) — Defines AutoMachineHost, runAutoStateMachine.
  - Exports: `AutoMachineHost`, `runAutoStateMachine`
  - Calls: `../../../core/logging/logger`, `../../../core/logging/tracer`, `../../../core/permissions/fileLimitGuard`, `../../../infra/llm/client`, `../../../tools/tools`, `./autoStepExecutor`
- **autoStepExecutor.ts** (88L) — Defines executeAutoStep, runAutoFixStep.
  - Exports: `executeAutoStep`, `runAutoFixStep`
  - Calls: `../../../core/logging/tracer`, `../../../infra/llm/client`, `./autoCommandStep`, `../../../tools/tools`, `./autoSteps`, `./taskLedger`
- **autoSteps.ts** (64L) — Defines RawPlanJson, stripThinkAndFences, parseJsonBlock, readFilesMap.
  - Exports: `RawPlanJson`, `stripThinkAndFences`, `parseJsonBlock`, `readFilesMap`, `buildLedgerSteps`, `buildAutoPlanPrompt`
  - Calls: `../../../core/logging/logger`, `./taskLedger`, `./workspaceIndex`
- **autoVerify.ts** (42L) — Defines getMaxAutoFixAttempts, isMissingRunnerOutput, buildPytestFallbackCommand, runAutoVerifyCommand.
  - Exports: `getMaxAutoFixAttempts`, `isMissingRunnerOutput`, `buildPytestFallbackCommand`, `runAutoVerifyCommand`
  - Calls: `../../../core/host/runtimeHost`, `../../../tools/terminalExec`
- **taskLedger.ts** (91L) — Defines AutoPhase, LedgerStep, AutoTaskLedger, readAutoLedger.
  - Exports: `AutoPhase`, `LedgerStep`, `AutoTaskLedger`, `readAutoLedger`, `writeAutoLedger`, `clearAutoLedger`
  - Calls: `../../../core/host/runtimeHost`
- **workspaceIndex.ts** (73L) — Defines WorkspaceIndex, buildWorkspaceIndex.
  - Exports: `WorkspaceIndex`, `buildWorkspaceIndex`
  - Calls: `../../../infra/storage/workspaceFiles`, `../../../tools/testTools`, `../../../core/permissions/secretGuard`
