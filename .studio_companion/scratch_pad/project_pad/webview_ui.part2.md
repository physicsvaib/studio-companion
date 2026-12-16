# Directory: webview-ui (part2)

Intent: Holds 8 module(s) under `webview-ui`. Read individual files only when editing them.

- **styles.css** (1558L) — Defines global CSS styles for the webview interface including layout, typography, colors, and responsive overflow handling.
- **summaryCards.ts** (88L) — Renders compacted conversation cards displaying token usage statistics and a list of summarized message lines.
  - Exports: `renderCompactedCard`, `renderTurnCompleteCard`
  - Calls: `./types`, `./expressCards`, `type`
- **toolCards.ts** (147L) — Defines diff summary types and renders collapsible tool cards with file preview boxes.
  - Exports: `DiffSummaryItem`, `renderDiffBox`, `createCollapsibleToolCard`, `collapseOlderToolCards`
- **toolMessageHandlers.ts** (124L) — Handles tool lifecycle messages by creating UI cards and parsing terminal command arguments.
  - Exports: `handleToolStart`, `handleToolOutput`, `handleToolFinish`
  - Calls: `./toolCards`, `./webviewHandlers`, `type`
- **transport.ts** (59L) — Creates client transport interfaces for VS Code postMessage communication and WebSocket connections.
  - Exports: `ClientTransport`, `createVsCodeTransport`, `createWebSocketTransport`, `resolveClientTransport`
  - Calls: `./types`, `type`
- **types.ts** (65L) — Defines TypeScript interfaces and types for the webview UI including models, attachments, and agent modes.
  - Exports: `AgentMode`, `VsCodeApi`, `ModelItem`, `SelectionAttachment`, `FileChip`, `ImageChip`
  - Calls: `./autocomplete`, `type`
- **uiStatusHandlers.ts** (46L) — Applies theme messages, microphone states, and context usage updates to the webview UI elements.
  - Exports: `applyThemeMessage`, `applyMicState`, `applyContextUsage`
  - Calls: `./types`, `./webviewHandlers`, `type`
- **webviewHandlers.ts** (165L) — Manages webview UI rendering, message handling, and integrates various card components for chat interactions.
  - Exports: `WebviewUiRefs`, `HandlerCallbacks`, `handleExtensionMessage`
  - Calls: `./toolCards`, `./expressCards`, `./doubtCard`, `./summaryCards`, `./expressPlanCard`, `./sessionRestore`
