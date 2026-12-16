# Directory: src/infra/storage

Intent: Holds 11 module(s) under `src/infra/storage`. Read individual files only when editing them.

- **companionPaths.ts** (76L) — Provides utility functions to resolve standard directory paths for workspace configuration and scratch data.
  - Exports: `getWorkspaceRootPath`, `getConfigDirPath`, `getScratchDirPath`, `getExtensionsDirPath`, `getMcpsDirPath`, `getMcpConfigPath`
  - Calls: `../../core/host/runtimeHost`
- **projectIndex.ts** (169L) — Maintains a project index by scanning files to track exports, imports, and metadata for fast code navigation.
  - Exports: `ProjectIndexEntry`, `ProjectIndexStats`, `readProjectIndexEntriesSync`, `runProjectIndex`, `ensureProjectIndexReady`, `refreshProjectIndexFast`
  - Calls: `./workspaceRoot`, `./projectPadScanner`, `../platform/workerBridge`, `../../core/logging/logger`
- **projectPad.ts** (181L) — Generates and refreshes project summary pads using LLMs to provide contextual overviews of the current workspace.
  - Exports: `readProjectPadIndexSync`, `ensureProjectPadReady`, `refreshProjectPadFast`, `runProjectRead`
  - Calls: `./workspaceRoot`, `../llm/client`, `../../core/config/contextConfig`, `../llm/types`, `../../core/logging/logger`, `./projectPadScanner`
- **projectPadScanner.ts** (139L) — Scans project directories to extract file metadata, imports, exports, and generates preview summaries for indexing.
  - Exports: `ScannedFileInfo`, `scanProjectCodeFiles`, `splitDirectoryClusters`, `dirToPadSlug`
- **projectRunInfo.ts** (43L) — Extracts executable commands from package.json or pyproject.toml files to suggest relevant run scripts for the project.
  - Exports: `extractProjectRunSection`
  - Calls: `./projectPadScanner`
- **scratchpad.ts** (136L) — Defines types and functions for reading, writing, and managing scratchpad files within the active workspace directory.
  - Exports: `ScratchPadFile`, `HandoffTask`, `getScratchFilePath`, `ensureScratchPadDir`, `writeScratchFile`, `readScratchFile`
  - Calls: `./workspaceRoot`, `./scratchpadLogs`
- **scratchpadLogs.ts** (141L) — Manages session-specific logs by appending edits, clearing records, and snapshotting/restoring scratchpad file states.
  - Exports: `appendLastEdited`, `markLastEditedCompleted`, `clearLastEdited`, `appendCompletedRecord`, `appendWorkLog`, `clearSessionScratchFiles`
  - Calls: `./scratchpad`
- **sessions.ts** (180L) — Handles creation, loading, saving, listing, and deleting chat sessions with support for UI messages and pending changes.
  - Exports: `UiMessageRecord`, `PendingChangeRecord`, `ChatSession`, `generateSessionTitle`, `createSessionId`, `saveSession`
  - Calls: `./workspaceRoot`, `../llm/types`, `../../engine/context/compactor`, `../../tools/tools`, `../../core/logging/logger`
- **stateStore.ts** (41L) — Provides an in-memory state store implementation for reading, writing, and clearing checkpoint data across different engine modes.
  - Exports: `StateStore`, `MemoryStateStore`, `ActiveCheckpoint`, `WorkspaceCheckpointStore`, `defaultCheckpointStore`
  - Calls: `../../engine/modes/harness/harnessPad`, `../../pipelines/pipelineRunner`, `../../engine/modes/auto/taskLedger`, `../../engine/modes/probe/probeLedger`
- **workspaceFiles.ts** (51L) — Finds files within the workspace directory using glob patterns while ignoring standard directories like node_modules and .git.
  - Exports: `findWorkspaceFiles`
  - Calls: `../../core/host/runtimeHost`
- **workspaceRoot.ts** (6L) — Retrieves the active workspace root path from the runtime host.
  - Exports: `getActiveWorkspaceRootPath`
  - Calls: `../../core/host/runtimeHost`
