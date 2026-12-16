# Directory: src/ui/sidebar

Intent: Holds 5 module(s) under `src/ui/sidebar`. Read individual files only when editing them.

- **messageRouter.ts** (138L) — Manages sidebar webview communication, model loading/unloading, and UI settings synchronization.
  - Exports: `MessageRouterHost`, `routeWebviewMessage`, `showWebviewErrorToast`
  - Calls: `../../infra/llm/types`, `../../core/config/themeConfig`, `../../tools/terminalRunner`, `../../tools/terminalExec`, `../../core/logging/logger`, `./settingsSync`
- **settingsHtml.ts** (85L) — Generates HTML content for the settings popover including controls for development granularity options.
  - Exports: `renderSettingsPopoverHtml`
- **settingsSync.ts** (166L) — Handles reading UI settings payloads and applying updates to provider configurations and theme selections.
  - Exports: `PerformanceProfile`, `UiSettingsPayload`, `readUiSettingsPayload`, `applyUiSettingUpdate`, `pickModelForSetting`
  - Calls: `../../core/config/themeConfig`, `../../core/config/settingsSchema`, `../../core/config/providerSync`
- **SidebarProvider.ts** (181L) — Implements the main sidebar panel provider integrating LLM clients, debug reports, and inline editing capabilities.
  - Exports: `SidebarProvider`
  - Calls: `../../infra/llm/client`, `../../core/logging/logger`, `../../infra/llm/types`, `../workspace/editorContext`, `../../engine/context/compactor`, `../../tools/diffProvider`
- **webviewHtml.ts** (125L) — Generates the HTML template for the sidebar webview with embedded scripts and styles.
  - Exports: `getNonce`, `getWebviewHtml`
  - Calls: `./settingsHtml`
