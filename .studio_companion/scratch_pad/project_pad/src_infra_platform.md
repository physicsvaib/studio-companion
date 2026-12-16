# Directory: src/infra/platform

Intent: Holds 9 module(s) under `src/infra/platform`. Read individual files only when editing them.

- **debugManual.ts** (73L) — Provides a debug manual guide for tracing application steps using Arize Phoenix or Jaeger visualization tools.
  - Exports: `DEBUG_MANUAL_MD`, `openDebugManual`
- **debugReport.ts** (105L) — Generates redacted debug reports containing model configuration, tracing data, and system environment details.
  - Exports: `DebugReportInput`, `buildRedactedDebugReport`, `createJaegerDebugReportFiles`
  - Calls: `../../core/config/contextConfig`, `../../core/logging/tracer`
- **osNotify.ts** (55L) — Spawns detached OS notification processes to display system alerts without blocking the main thread.
  - Exports: `sendOsNotification`
- **stt.ts** (83L) — Resolves and executes native speech-to-text recording commands based on the current operating system platform.
  - Exports: `NativeMicRecorder`
  - Calls: `../../core/logging/logger`, `../../core/config/sttConfig`, `./whisperClient`
- **troubleshootingGuide.ts** (67L) — Provides a markdown guide for resolving VS Code freezes caused by GPU acceleration conflicts with local LLMs.
  - Exports: `TROUBLESHOOTING_GUIDE_MD`, `openTroubleshootingGuide`
- **vscodeEditorHost.ts** (110L) — Creates an editor host instance that resolves relative file paths and locates symbols within text documents.
  - Exports: `createVscodeEditorHost`
  - Calls: `../../core/host/runtimeHost`, `../../tools/diffProvider`
- **vscodeHost.ts** (41L) — Constructs a runtime host object that retrieves the active workspace root directory and configuration settings.
  - Exports: `createVscodeRuntimeHost`
  - Calls: `../../core/host/runtimeHost`, `../../tools/diffProvider`, `./vscodeEditorHost`
- **whisperClient.ts** (154L) — Formats Whisper execution errors and transcribes WAV files using the configured speech-to-text binary.
  - Exports: `formatWhisperExecError`, `transcribeWavFile`
  - Calls: `../../core/host/runtimeHost`, `../../core/logging/logger`, `../../core/config/sttConfig`
- **workerBridge.ts** (48L) — Manages repository worker threads to execute asynchronous tasks like project scanning or text searching.
  - Exports: `runRepoWorkerTask`
