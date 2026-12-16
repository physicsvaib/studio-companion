# Studio Companion — Project Design Guide

<!-- max_file_lines: 180 -->

## Architecture & Layer Seams
- `src/core/`, `src/infra/llm/`, `src/infra/storage/`, `src/infra/mcp/`, `src/personas/`, `src/pipelines/`, `src/engine/context/`, and `src/engine/loop/` must stay pure Node/TypeScript with **zero `vscode` imports**—access host capabilities through `RuntimeHost` (`src/core/host/runtimeHost.ts`).
- `src/ui/` and `webview-ui/` communicate strictly via typed IPC messages (`src/shared/ipcContract.ts`, `src/ui/sidebar/messageRouter.ts`, `webview-ui/webviewHandlers.ts`).
- Keep `src/extension.ts` thin: delegate UI menus, providers, and runners to dedicated modules.

## File & Function Boundaries
- Keep every `.ts` file under `src/` and `webview-ui/` at or below **180 lines** (configured limit).
- Decompose by cohesive domain responsibility—never split functions arbitrarily or name helpers with `And` just to satisfy line limits.
- Keep functions short and flat (early returns, single level of abstraction) with zero comments or docstrings in generated code.

## Quality, Testing & No-Shortcuts Rules
- Never add lint/type suppression comments (`eslint-disable`, `@ts-ignore`, `@ts-nocheck`, `# noqa`) or empty `catch {}` blocks.
- Tests (`src/test/*.test.mjs`) must import and exercise real project modules/contracts—no assertion-free or hardcoded-literal theater tests.
- Work in small verifiable increments and consolidate duplication between features.
