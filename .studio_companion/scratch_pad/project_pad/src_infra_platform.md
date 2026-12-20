# Directory: src/infra/platform

Intent: Holds 14 module(s) under `src/infra/platform`. Read individual files only when editing them.

- **debugManual.ts** (73L) — Defines DEBUG_MANUAL_MD, openDebugManual.
  - Exports: `DEBUG_MANUAL_MD`, `openDebugManual`
- **debugReport.ts** (79L) — Defines DebugReportInput, buildRedactedDebugReport, createJaegerDebugReportFiles.
  - Exports: `DebugReportInput`, `buildRedactedDebugReport`, `createJaegerDebugReportFiles`
  - Calls: `../../core/config/contextConfig`, `../../core/logging/tracer`, `./debugReportMarkdown`
- **debugReportMarkdown.ts** (42L) — Defines formatDebugReportMarkdown.
  - Exports: `formatDebugReportMarkdown`
- **osNotify.ts** (55L) — Defines sendOsNotification.
  - Exports: `sendOsNotification`
- **stt.ts** (92L) — Defines NativeMicRecorder.
  - Exports: `NativeMicRecorder`
  - Calls: `../../core/logging/logger`, `./whisperClient`, `./sttRecorderCmd`, `./sttLiveSnapshot`, `../../core/config/sttConfig`
- **sttLiveSnapshot.ts** (49L) — Defines buildWavHeader, snapshotWavWithHeader.
  - Exports: `buildWavHeader`, `snapshotWavWithHeader`
- **sttRecorderCmd.ts** (33L) — Defines resolveRecorderCommand.
  - Exports: `resolveRecorderCommand`
  - Calls: `../../core/config/sttConfig`
- **troubleshootingGuide.ts** (67L) — Defines TROUBLESHOOTING_GUIDE_MD, openTroubleshootingGuide.
  - Exports: `TROUBLESHOOTING_GUIDE_MD`, `openTroubleshootingGuide`
- **vscodeEditorHost.ts** (51L) — Defines createVscodeEditorHost.
  - Exports: `createVscodeEditorHost`
  - Calls: `../../core/host/runtimeHost`, `../../tools/diffProvider`, `./vscodeEditorNav`
- **vscodeEditorNav.ts** (68L) — Defines resolveEditorUri, getEditorSymbols, findEditorReferences, getEditorDefinition.
  - Exports: `resolveEditorUri`, `getEditorSymbols`, `findEditorReferences`, `getEditorDefinition`
- **vscodeHost.ts** (41L) — Defines createVscodeRuntimeHost.
  - Exports: `createVscodeRuntimeHost`
  - Calls: `../../core/host/runtimeHost`, `../../tools/diffProvider`, `./vscodeEditorHost`
- **whisperClient.ts** (96L) — Defines formatWhisperExecError, transcribeWavFile.
  - Exports: `formatWhisperExecError`, `transcribeWavFile`
  - Calls: `../../core/host/runtimeHost`, `../../core/logging/logger`, `../../core/config/sttConfig`, `./whisperTransports`
- **whisperTransports.ts** (57L) — Defines transcribeViaHttp, transcribeViaWhisperCli.
  - Exports: `transcribeViaHttp`, `transcribeViaWhisperCli`
  - Calls: `../../core/config/sttConfig`
- **workerBridge.ts** (48L) — Defines runRepoWorkerTask.
  - Exports: `runRepoWorkerTask`
