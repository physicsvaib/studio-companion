# Directory: src/ui/workspace

Intent: Holds 7 module(s) under `src/ui/workspace`. Read individual files only when editing them.

- **attachmentIO.ts** (105L) — Handles reading image files from URIs, parsing raw data into file paths, and reporting attachment failures.
  - Exports: `tryReadImageUri`, `loadAttachmentsFromList`, `parseRawToUri`, `reportAttachFailure`, `pickWorkspaceFilesForAttachment`
  - Calls: `../../engine/context/context`, `./editorContext`, `../../core/permissions/secretGuard`, `../../tools/tools`, `../../core/logging/logger`
- **attachments.ts** (177L) — Handles file attachment management, token estimation, and sensitive file path validation.
  - Exports: `AttachmentUpdateHost`, `AttachmentManager`
  - Calls: `../../engine/context/context`, `./editorContext`, `../../core/permissions/secretGuard`, `../../tools/tools`, `../../infra/llm/types`, `./attachmentIO`
- **changedFiles.ts** (132L) — Tracks modified files in the workspace by recording their status, content changes, and managing snapshot diffs.
  - Exports: `ChangedFileRecord`, `ChangedFilesManager`
  - Calls: `../../tools/diffProvider`, `../../infra/storage/scratchpad`, `../../tools/tools`
- **editorContext.ts** (62L) — Provides context about the active editor by retrieving selections, file snapshots, and converting URIs to attachments.
  - Exports: `getActiveSelection`, `getActiveFileSnapshot`, `readUriAsAttachment`
  - Calls: `../../engine/context/context`
- **projectSetup.ts** (68L) — Ensures project guidance is generated or loaded from rulesets when the agent mode is not readonly.
  - Exports: `ensureProjectGuidance`, `exportChatTranscript`
  - Calls: `../../infra/llm/client`, `../../infra/llm/types`, `../../core/config/ruleset`, `../../infra/storage/sessions`
- **sessionPicker.ts** (137L) — Manages chat session selection, persistence, and deletion through a quick pick interface for users.
  - Exports: `SessionPickerHost`, `showSessionsQuickPick`
  - Calls: `../../infra/storage/sessions`
- **workspaceEvents.ts** (145L) — Registers workspace watchers to handle file changes, persona lists, pipelines, and various UI interactions.
  - Exports: `registerWorkspaceWatchers`, `emitWorkspaceFileList`, `emitPersonaList`, `emitPipelineList`, `openWorkspaceFilePath`, `openHandoffDoc`
  - Calls: `../../infra/llm/client`, `../../core/config/contextConfig`, `../../personas/personas`, `../../pipelines/pipelines`, `../../core/config/ruleset`, `../../infra/storage/scratchpad`
