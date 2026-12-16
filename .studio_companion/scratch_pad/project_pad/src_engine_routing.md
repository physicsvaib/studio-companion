# Directory: src/engine/routing

Intent: Holds 4 module(s) under `src/engine/routing`. Read individual files only when editing them.

- **intentRouter.ts** (151L) — Classifies incoming user messages into routing tiers (chat, QA, or agent) using an LLM-based decision model.
  - Exports: `RouteTier`, `RouteDecision`, `buildRouteDecision`, `resolveTurnRoute`
  - Calls: `../../infra/llm/client`, `../../infra/llm/types`, `../../core/config/contextConfigTypes`, `./preprocess`
- **methodology.ts** (98L) — Runs methodology discovery using an LLM client to generate interactive doubts based on user prompts and context.
  - Exports: `runMethodologyDiscovery`, `saveDiscoveryToScratchpad`
  - Calls: `../../infra/llm/client`, `../../infra/llm/types`, `../context/context`, `../../infra/storage/scratchpad`, `./methodologyDefaults`
- **methodologyDefaults.ts** (107L) — Provides utility functions to map methodology modes to labels, prompt notes, and default doubt configurations.
  - Exports: `getMethodologyLabel`, `getMethodologyPromptNote`, `parseDoubtJson`, `defaultDoubtFor`
  - Calls: `../../infra/llm/types`
- **preprocess.ts** (100L) — Preprocesses user input to determine intent categories like conversational chat, QA inspection, or task execution.
  - Exports: `UserIntent`, `PreprocessResult`, `classifyUserIntent`
