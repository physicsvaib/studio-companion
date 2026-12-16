# Directory: src/tools (part2)

Intent: Holds 4 module(s) under `src/tools`. Read individual files only when editing them.

- **toolMiddleware.ts** (39L) — Defines the context and composition logic for middleware handling tool calls in an agent loop.
  - Exports: `ToolMiddlewareContext`, `ToolMiddleware`, `composeToolMiddleware`
  - Calls: `../infra/llm/types`, `../personas/personas`, `./diffProvider`, `./snapshotDiff`, `../engine/loop/loop`, `type`
- **toolSchemas.ts** (74L) — Categorizes tools into read-only and mutating sets and provides definitions for the entire tool catalog.
  - Exports: `isMutatingTool`, `ALL_TOOLS`, `LOAD_TOOLS_DEF`, `getToolsForMode`, `getToolCatalogPrompt`
  - Calls: `../infra/llm/types`, `./coreToolSchemas`, `./gitToolSchemas`, `./registry`, `./proToolSchemas`
- **toolStepExecutor.ts** (158L) — Executes approved tool calls, manages output trimming, and handles policy checks within a tool step.
  - Exports: `trimOlderToolOutputs`, `handleLoadToolsCall`, `isOutsideProjectPath`, `evaluateToolApproval`, `executeApprovedToolCall`
  - Calls: `../infra/llm/types`, `./diffProvider`, `../personas/personas`, `../personas/personaPolicy`, `../core/permissions/decisionEngine`, `../core/events/eventBus`
- **tools.ts** (127L) — Orchestrates tool execution by routing requests to git, LSP, read, registry, or builtin packs while enforcing safety limits.
  - Exports: `ToolExecutionResult`, `executeTool`
  - Calls: `../core/host/runtimeHost`, `../core/config/contextConfig`, `../core/config/contextConfigTypes`, `./gitTools`, `./lspTools`, `./readTools`
