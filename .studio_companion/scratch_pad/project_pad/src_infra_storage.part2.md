# Directory: src/infra/storage (part2)

Intent: Holds 5 module(s) under `src/infra/storage`. Read individual files only when editing them.

- **sessionStore.ts** (62L) — Defines getSessionsDirPath, saveSession, loadSession, listSessionIdsByMtime.
  - Exports: `getSessionsDirPath`, `saveSession`, `loadSession`, `listSessionIdsByMtime`
  - Calls: `./workspaceRoot`, `../../core/logging/logger`, `./sessionTypes`, `./sessions`
- **sessionTypes.ts** (72L) — Defines UiMessageRecord, PendingChangeRecord, ChatSession, compactSessionForStorage.
  - Exports: `UiMessageRecord`, `PendingChangeRecord`, `ChatSession`, `compactSessionForStorage`, `normalizeLoadedSession`
  - Calls: `../llm/types`, `../../engine/context/compactor`, `../../tools/tools`
- **stateStore.ts** (47L) — Defines StateStore, MemoryStateStore, ActiveCheckpoint, WorkspaceCheckpointStore.
  - Exports: `StateStore`, `MemoryStateStore`, `ActiveCheckpoint`, `WorkspaceCheckpointStore`, `defaultCheckpointStore`
  - Calls: `../../engine/modes/harness/harnessPad`, `../../pipelines/pipelineRunner`, `../../engine/modes/auto/taskLedger`, `../../engine/modes/probe/probeLedger`
- **workspaceFiles.ts** (51L) — Defines findWorkspaceFiles.
  - Exports: `findWorkspaceFiles`
  - Calls: `../../core/host/runtimeHost`
- **workspaceRoot.ts** (6L) — Defines getActiveWorkspaceRootPath.
  - Exports: `getActiveWorkspaceRootPath`
  - Calls: `../../core/host/runtimeHost`
