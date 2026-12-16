# Directory: src/engine/modes/express

Intent: Holds 3 module(s) under `src/engine/modes/express`. Read individual files only when editing them.

- **express.ts** (135L) — Orchestrates the Express mode worker loop using LLM clients, personas, and scratchpad storage for task execution.
  - Exports: `runExpressWorkerLoop`
  - Calls: `../../../infra/llm/client`, `../../../infra/llm/types`, `../../../tools/diffProvider`, `../../loop/loop`, `../../../personas/personas`, `../../../infra/storage/scratchpad`
- **expressPlanner.ts** (165L) — Executes the Express planner to generate tasks, refine plans, and summarize completion via LLM interactions.
  - Exports: `runExpressPlanner`, `refineExpressPlan`, `summarizeExpressCompletion`
  - Calls: `../../../infra/llm/client`, `../../../infra/llm/types`, `../../routing/methodology`, `../../context/context`, `../../../core/config/ruleset`, `../../../core/permissions/fileLimitGuard`
- **expressTypes.ts** (84L) — Declares TypeScript interfaces for Express mode outcomes, callbacks, and JSON parsing utilities.
  - Exports: `ExpressPlanOutcome`, `ExpressCallbacks`, `parsePlannerJson`
  - Calls: `../../loop/loopHelpers`, `../../../infra/llm/types`, `../../../infra/storage/scratchpad`, `../../../tools/tools`
