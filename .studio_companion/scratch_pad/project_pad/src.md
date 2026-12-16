# Directory: src

Intent: Holds 1 module(s) under `src`. Read individual files only when editing them.

- **extension.ts** (157L) — Activates the VS Code extension by initializing providers, setting up runtime hosts, and ensuring necessary configuration files exist.
  - Exports: `activate`, `deactivate`
  - Calls: `./ui/sidebar/SidebarProvider`, `./tools/diffProvider`, `./engine/modes/inline/codeActions`, `./engine/modes/inline/inlineCompletion`, `./core/logging/logger`, `./core/host/runtimeHost`
