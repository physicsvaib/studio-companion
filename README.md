# Studio Companion

Local LM Studio chat, model manager, and multi-mode coding agent in the VS Code Activity Bar.

## Key Features
- **Modes**: `Ask` (Read-Only), `Agent` (Manual Approval), `Auto` (Autonomous), `Express` (Planner + Worker Loop), and `Harness` (PM → QA → Architect → Dev → QA).
- **Purpose-Built Tools**: Lazy-loaded (`load_tools`) file, symbol, LSP (`read_range`, `find_references`, `get_definition`), testing (`detect_test_runner`, `run_tests`, `check_build`), streaming `run_terminal` with process kill, and Git tools.
- **Smart Mentions**: `@file`, `@problems`, `@diff`, and `@terminal`.
- **Inline Quick Edit**: Select code and press `Ctrl+Alt+K` (`Cmd+Alt+K` on macOS) for an inline diff preview.
- **Per-Session Scratchpad & Checkpoints**: Saves `scratch_pad` per session, preserves it as a warm cache on New Chat (`+`), resets cleanly on `/clear`, and supports per-turn rollback.

## Workspace Configuration (`.studio_companion/config/`)
- `context_config.json`: `default_context_limit`, `manual_context_limit`, `max_agent_steps`, `verify_command`, `fast_model`, and `lmstudio_load_defaults`.
- `permissions.json`: Auto-approved terminal command prefixes.
- `ignore_paths`: Extra sensitive file/folder patterns to protect from reads/attachments.
- `theme_config.json`: Theme (`default`, `cyberpunk`, `aurora`, `sunset`, `oceanic`, `synthwave`) and CSS variable overrides.

## Development
```bash
npm install
npm run typecheck
npm run build
npm test
npm run vsix
```
