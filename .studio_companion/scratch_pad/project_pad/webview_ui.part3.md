# Directory: webview-ui (part3)

Intent: Holds 11 module(s) under `webview-ui`. Read individual files only when editing them.

- **toolApprovalActions.ts** (77L) — Defines attachTerminalStreamControls, attachToolApprovalActions.
  - Exports: `attachTerminalStreamControls`, `attachToolApprovalActions`
  - Calls: `./webviewHandlers`, `type`
- **toolCards.ts** (95L) — Defines createCollapsibleToolCard, collapseOlderToolCards.
  - Exports: `createCollapsibleToolCard`, `collapseOlderToolCards`
  - Calls: `./diffBox`
- **toolMessageHandlers.ts** (68L) — Defines handleToolStart, handleToolOutput, handleToolFinish.
  - Exports: `handleToolStart`, `handleToolOutput`, `handleToolFinish`
  - Calls: `./toolCards`, `./toolApprovalActions`, `./webviewHandlers`, `type`
- **transport.ts** (59L) — Defines ClientTransport, createVsCodeTransport, createWebSocketTransport, resolveClientTransport.
  - Exports: `ClientTransport`, `createVsCodeTransport`, `createWebSocketTransport`, `resolveClientTransport`
  - Calls: `./types`, `type`
- **ttsPlayer.ts** (90L) — Defines setTtsLogger, unlockTtsAudio, enqueueTtsAudio, stopTtsPlayback.
  - Exports: `setTtsLogger`, `unlockTtsAudio`, `enqueueTtsAudio`, `stopTtsPlayback`, `setTtsPlaybackRate`, `applyTtsState`
  - Calls: `./webviewTypes`, `type`
- **types.ts** (66L) — Defines AgentMode, VsCodeApi, ModelItem, SelectionAttachment.
  - Exports: `AgentMode`, `VsCodeApi`, `ModelItem`, `SelectionAttachment`, `FileChip`, `ImageChip`
  - Calls: `./autocomplete`, `type`
- **uiStatusHandlers.ts** (46L) — Defines applyThemeMessage, applyMicState, applyContextUsage.
  - Exports: `applyThemeMessage`, `applyMicState`, `applyContextUsage`
  - Calls: `./types`, `./webviewHandlers`, `type`
- **webviewDomRefs.ts** (67L) — Defines attachGlobalErrorHandlers, getWebviewUiRefs, getAuxiliaryNodes, createJumpLatestButton.
  - Exports: `attachGlobalErrorHandlers`, `getWebviewUiRefs`, `getAuxiliaryNodes`, `createJumpLatestButton`
  - Calls: `./types`, `./webviewTypes`, `type`
- **webviewHandlers.ts** (93L) — Defines handleExtensionMessage.
  - Exports: `handleExtensionMessage`
  - Calls: `./ttsPlayer`, `./toolCards`, `./expressCards`, `./doubtCard`, `./summaryCards`, `./expressPlanCard`
- **webviewSessionHandlers.ts** (68L) — Defines updateCustomPipelineOptions, handleRestoreSession, handleExpressProgress, handleAttentionAlert.
  - Exports: `updateCustomPipelineOptions`, `handleRestoreSession`, `handleExpressProgress`, `handleAttentionAlert`
  - Calls: `./expressProgressPanel`, `./sessionRestore`, `./webviewTypes`, `type`
- **webviewTypes.ts** (57L) — Defines WebviewUiRefs, HandlerCallbacks.
  - Exports: `WebviewUiRefs`, `HandlerCallbacks`
  - Calls: `./expressCards`, `./loadingGame`, `./sessionRestore`, `type`
