# Directory: src/engine/context

Intent: Holds 6 module(s) under `src/engine/context`. Read individual files only when editing them.

- **compactor.ts** (101L) — Estimates conversation history tokens and compacts messages using an LLM to fit context limits.
  - Exports: `estimateHistoryTokens`, `compactConversation`
  - Calls: `../../infra/llm/client`, `../../infra/llm/types`, `./context`, `../../core/config/contextConfig`, `../../infra/storage/scratchpad`, `./compactorParser`
- **compactorParser.ts** (68L) — Defines data structures for compacted conversation entities and parses JSON responses from the compaction model.
  - Exports: `CompactionEntities`, `CompactionResult`, `parseCompactionJson`
- **context.ts** (34L) — Defines interfaces for active selections and attached file info, plus exports a function to estimate text tokens.
  - Exports: `ActiveSelection`, `AttachedFileInfo`, `estimateTextTokens`, `getWorkspaceSummary`
  - Calls: `../../core/host/runtimeHost`
- **groundingPack.ts** (80L) — Builds a grounding pack by reading and summarizing relevant project files like package.json.
  - Exports: `buildGroundingPack`
  - Calls: `../../core/host/runtimeHost`, `../../infra/storage/projectIndex`, `../routing/preprocess`, `../../core/permissions/secretGuard`
- **smartMentions.ts** (43L) — Resolves smart mentions in text by fetching workspace diagnostics or terminal output when specific keywords are detected.
  - Exports: `resolveSmartMentions`
  - Calls: `../../core/host/runtimeHost`, `../../infra/storage/workspaceRoot`, `../../tools/terminalExec`
- **systemPrompt.ts** (141L) — Constructs the system prompt by integrating workspace context, rules, and tool catalogs.
  - Exports: `buildSystemPrompt`
  - Calls: `../../core/host/runtimeHost`, `../../infra/llm/types`, `../../core/config/contextConfigTypes`, `../routing/methodology`, `./context`, `../../infra/storage/projectPad`
