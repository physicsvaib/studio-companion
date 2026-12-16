# Directory: src/ui/runners

Intent: Holds 9 module(s) under `src/ui/runners`. Read individual files only when editing them.

- **agentTurnRunner.ts** (164L) — Executes normal agent turns by managing loops, streaming responses, and handling tool calls or terminal execution.
  - Exports: `runNormalAgentTurn`
  - Calls: `../../infra/llm/types`, `../../engine/loop/loop`, `../../core/config/contextConfigTypes`, `../../personas/personas`, `../../engine/routing/preprocess`, `../../infra/storage/scratchpad`
- **agentTurnTypes.ts** (28L) — Defines the AgentTurnHost interface to manage LLM clients, diff providers, chat history, and user approval requests.
  - Exports: `AgentTurnHost`
  - Calls: `../../engine/loop/loopHelpers`, `../../infra/llm/client`, `../../infra/llm/types`, `../../tools/diffProvider`, `../../infra/storage/sessions`, `../../tools/tools`
- **autoHost.ts** (81L) — Runs automatic AI turns by refreshing project data, managing task ledgers, and executing auto state machines.
  - Exports: `runAutoTurn`
  - Calls: `../../infra/storage/projectPad`, `../../infra/storage/projectIndex`, `../controllers/providerContext`, `../../engine/modes/auto/taskLedger`, `../../engine/modes/auto/autoStateMachine`, `../../infra/storage/scratchpad`
- **expressPlanRunner.ts** (98L) — Defines the ExpressHost interface and exports functions to start or refine an express plan.
  - Exports: `ExpressHost`, `startOrRefineExpressPlan`
  - Calls: `../../engine/loop/loopHelpers`, `../../infra/llm/client`, `../../infra/llm/types`, `../../tools/diffProvider`, `../../personas/personas`, `../../engine/modes/express/express`
- **expressRunner.ts** (122L) — Executes Express plans by managing LLM loops, streaming batches, and committing self-generated code changes.
  - Exports: `executeExpressPlan`, `handlePushSelfChanges`
  - Calls: `../../core/config/contextConfigTypes`, `../../infra/llm/types`, `../../engine/modes/express/express`, `../../infra/storage/scratchpad`, `../../infra/storage/projectPad`, `../../infra/storage/projectIndex`
- **harnessHost.ts** (95L) — Runs harness turns by processing user input, tracking generation streams, and managing turn-specific abort controllers.
  - Exports: `runHarnessTurn`
  - Calls: `../../infra/llm/types`, `../../engine/modes/harness/harnessRunner`, `../controllers/providerContext`
- **pipelineHost.ts** (86L) — Executes custom pipelines by retrieving pipeline definitions and handling errors when specified pipelines are missing.
  - Exports: `runPipelineTurn`
  - Calls: `../../infra/llm/types`, `../../pipelines/pipelines`, `../../pipelines/pipelineRunner`, `../controllers/providerContext`
- **probeHost.ts** (81L) — Manages probe turns by refreshing project state, checking workspace roots, and running probe state machines.
  - Exports: `runProbeTurn`
  - Calls: `../../infra/storage/projectPad`, `../../infra/storage/projectIndex`, `../../core/host/runtimeHost`, `../controllers/providerContext`, `../../engine/modes/probe/probeLedger`, `../../engine/modes/probe/probeStateMachine`
- **registerModes.ts** (123L) — Registers built-in AI modes like Express, Harness, Pipeline, and Probe with the system mode registry.
  - Exports: `UiModeInput`, `ensureBuiltinModesRegistered`
  - Calls: `../../personas/personas`, `../../engine/modes/modeRegistry`, `../../engine/modes/auto/taskLedger`, `../../engine/modes/probe/probeLedger`, `../controllers/providerHosts`, `./autoHost`
