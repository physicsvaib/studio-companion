# Directory: src/engine/modes/express

Intent: Holds 5 module(s) under `src/engine/modes/express`. Read individual files only when editing them.

- **express.ts** (85L) — Defines runExpressWorkerLoop.
  - Exports: `runExpressWorkerLoop`
  - Calls: `../../../infra/llm/client`, `../../../infra/llm/types`, `../../../infra/storage/scratchpad`, `../../../personas/personas`, `../../../tools/diffProvider`, `../../../tools/tools`
- **expressPlanner.ts** (99L) — Defines runExpressPlanner.
  - Exports: `runExpressPlanner`
  - Calls: `../../../core/config/ruleset`, `../../../core/permissions/fileLimitGuard`, `../../../infra/llm/client`, `../../../infra/llm/types`, `../../../infra/storage/scratchpad`, `../../../personas/personas`
- **expressPlanRefiner.ts** (83L) — Defines writeExpressPlanScratchpad, refineExpressPlan, summarizeExpressCompletion.
  - Exports: `writeExpressPlanScratchpad`, `refineExpressPlan`, `summarizeExpressCompletion`
  - Calls: `../../../infra/llm/client`, `../../../infra/llm/types`, `../../../infra/storage/scratchpad`, `./expressTypes`
- **expressTypes.ts** (84L) — Defines ExpressPlanOutcome, ExpressCallbacks, parsePlannerJson.
  - Exports: `ExpressPlanOutcome`, `ExpressCallbacks`, `parsePlannerJson`
  - Calls: `../../loop/loopHelpers`, `../../../infra/llm/types`, `../../../infra/storage/scratchpad`, `../../../tools/tools`
- **expressWorker.ts** (83L) — Defines buildExpressWorkerPrompt, executeExpressAttempt.
  - Exports: `buildExpressWorkerPrompt`, `executeExpressAttempt`
  - Calls: `../../../infra/llm/client`, `../../../infra/llm/types`, `../../../infra/storage/scratchpad`, `../../../personas/personas`, `../../../tools/diffProvider`, `../../../tools/tools`
