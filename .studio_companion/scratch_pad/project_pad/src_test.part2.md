# Directory: src/test (part2)

Intent: Holds 10 module(s) under `src/test`. Read individual files only when editing them.

- **projectPadAuto.test.mjs** (27L) — Tests project pad auto-refresh logic, routing questions to QA inspection, and extracting run instructions across modes.
  - Exports: `refreshProjectPadFast`
  - Calls: `test`, `assert`, `fs`, `path`
- **providerSync.test.mjs** (27L) — Validates provider default ports and two-way sync helpers in extension settings and VS Code config.
  - Exports: `resolveBaseUrlForProviderChange`, `resolveProviderForUrlChange`
  - Calls: `test`, `assert`, `fs`, `path`
- **runtimeHost.test.mjs** (56L) — Ensures core, storage, LLM, MCP, personas, pipelines, and engine modules have zero VS Code imports.
  - Calls: `test`, `assert`, `fs`, `path`
- **secretGuard.test.mjs** (72L) — Defines regex patterns to identify secret files like .env, keys, and credentials for security checks.
  - Calls: `test`, `assert`, `fs`, `os`, `path`
- **sseStreamDone.test.mjs** (21L) — Verifies SSE stream and Ollama chat exit immediately on DONE signals instead of waiting for idle timeouts.
  - Calls: `test`, `assert`, `fs`, `path`
- **sttWhisper.test.mjs** (20L) — Validates Whisper client error formatting, Python environment probing, and WAV decoding via wave+numpy to bypass metadata errors.
  - Exports: `formatWhisperExecError`
  - Calls: `test`, `assert`, `fs`, `path`
- **terminalCwd.test.mjs** (67L) — Tests terminal command resolution logic ensuring the current working directory remains strictly inside the open VS Code workspace.
  - Calls: `test`, `assert`, `fs`, `os`, `path`
- **tracer.test.mjs** (60L) — Confirms tracer implementation uses AsyncLocalStorage for spans and exports traces via OTLP or HTTP to a local Jaeger UI.
  - Exports: `withSpan`, `flushTraces`, `buildJaegerUiTracesJson`, `createJaegerDebugReportFiles`
  - Calls: `test`, `assert`, `fs`, `path`
- **uiContract.test.mjs** (46L) — Validates zero drift between UI/extension message contracts, DOM IDs, and package.json commands via recursive file walking.
  - Calls: `test`, `assert`, `fs`, `path`
- **webviewQol.test.mjs** (54L) — Validates PromptHistoryController factory creation by stripping TypeScript types from the source code for runtime testing.
  - Exports: `PromptHistoryController`, `createPromptHistory`
  - Calls: `test`, `assert`, `fs`, `path`
