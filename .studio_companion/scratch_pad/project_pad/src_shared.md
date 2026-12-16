# Directory: src/shared

Intent: Holds 1 module(s) under `src/shared`. Read individual files only when editing them.

- **ipcContract.ts** (30L) — Declares TypeScript union types for bidirectional IPC messages between the host application and webview UI.
  - Exports: `HostToWebviewMessage`, `WebviewToHostMessage`
  - Calls: `../infra/llm/types`, `../engine/loop/loopHelpers`
