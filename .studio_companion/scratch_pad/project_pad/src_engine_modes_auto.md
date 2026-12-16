# Directory: src/engine/modes/auto

Intent: Holds 4 module(s) under `src/engine/modes/auto`. Read individual files only when editing them.

- **autoStateMachine.ts** (181L) — Manages the automated agent execution lifecycle by coordinating tools, terminal commands, workspace indexing, and verification.
  - Exports: `AutoMachineHost`, `runAutoStateMachine`
  - Calls: `../../../infra/llm/client`, `../../../tools/tools`, `../../../tools/terminalExec`, `./autoVerify`, `./workspaceIndex`, `./taskLedger`
- **autoVerify.ts** (34L) — Handles command execution for automated verification by detecting missing runners and constructing appropriate test commands.
  - Exports: `isMissingRunnerOutput`, `buildPytestFallbackCommand`, `runAutoVerifyCommand`
  - Calls: `../../../tools/terminalExec`
- **taskLedger.ts** (91L) — Defines types and functions for managing task execution phases, steps, and ledger state persistence.
  - Exports: `AutoPhase`, `LedgerStep`, `AutoTaskLedger`, `readAutoLedger`, `writeAutoLedger`, `clearAutoLedger`
  - Calls: `../../../core/host/runtimeHost`
- **workspaceIndex.ts** (73L) — Builds a workspace index by scanning files, filtering sensitive paths, and detecting test commands.
  - Exports: `WorkspaceIndex`, `buildWorkspaceIndex`
  - Calls: `../../../infra/storage/workspaceFiles`, `../../../tools/testTools`, `../../../core/permissions/secretGuard`
