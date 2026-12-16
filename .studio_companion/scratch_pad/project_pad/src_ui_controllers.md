# Directory: src/ui/controllers

Intent: Holds 7 module(s) under `src/ui/controllers`. Read individual files only when editing them.

- **modelController.ts** (153L) — Manages LLM model loading, configuration synchronization, and token estimation for the application.
  - Exports: `ModelController`
  - Calls: `../../infra/llm/client`, `../../infra/llm/types`, `../../engine/context/context`, `../../engine/context/compactor`, `../../engine/loop/loop`, `../../core/config/contextConfig`
- **providerContext.ts** (142L) — Defines the provider context interface integrating LLM clients, diff providers, personas, and various UI host controllers.
  - Exports: `ProviderContext`, `createExpressHost`, `createSlashHost`
  - Calls: `../../infra/llm/client`, `../../infra/llm/types`, `../../tools/diffProvider`, `../../infra/platform/stt`, `../../personas/personas`, `../../infra/storage/projectPad`
- **providerHosts.ts** (115L) — Defines createRouterHost.
  - Exports: `createRouterHost`
  - Calls: `../../core/logging/logger`, `../../infra/llm/types`, `../../infra/storage/scratchpad`, `../../core/permissions/permissions`, `../runners/expressRunner`, `../sidebar/messageRouter`
- **sessionController.ts** (164L) — Handles chat session lifecycle including history management, snapshotting, restoration, and title generation for user interactions.
  - Exports: `SessionController`
  - Calls: `../../infra/llm/types`, `../../tools/diffProvider`, `../../infra/storage/scratchpad`, `../../infra/storage/sessions`, `../../tools/tools`, `../workspace/changedFiles`
- **slashCommands.ts** (146L) — Defines slash command handlers to list personas, pipelines, skills, and manage theme configurations.
  - Exports: `SlashCommandHost`, `tryHandleSlashCommand`
  - Calls: `../../infra/llm/types`, `../../personas/personas`, `../../pipelines/pipelines`, `../../core/config/ruleset`, `../../infra/storage/scratchpad`, `../../core/config/themeConfig`
- **turnSetup.ts** (104L) — Builds recent chat digests, resolves target folders, and runs methodology discovery steps for AI turns.
  - Exports: `buildRecentChatDigest`, `resolveTargetFolderIfNeeded`, `runMethodologyDiscoveryStep`
  - Calls: `../../infra/llm/client`, `../../infra/llm/types`, `../../engine/routing/methodology`, `../../infra/storage/scratchpad`, `../workspace/projectSetup`
- **userMessagePipeline.ts** (177L) — Executes the user message pipeline by resolving intents, personas, smart mentions, and building grounding packs.
  - Exports: `UserMessagePipelineState`, `runUserMessagePipeline`
  - Calls: `../../infra/llm/types`, `../../engine/context/context`, `../../engine/context/compactor`, `../../engine/loop/loop`, `../../engine/routing/intentRouter`, `../../personas/personas`
