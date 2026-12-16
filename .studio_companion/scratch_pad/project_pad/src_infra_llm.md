# Directory: src/infra/llm

Intent: Holds 8 module(s) under `src/infra/llm`. Read individual files only when editing them.

- **client.ts** (130L) — Implements the LMStudioClient class to manage LLM connections, handle request queues, and interact with model providers.
  - Exports: `LMStudioClient`
  - Calls: `../../core/host/runtimeHost`, `./types`, `../../core/config/contextConfigTypes`, `../../core/logging/logger`, `./modelApi`, `./providerDetect`
- **fimClient.ts** (86L) — Handles Function Calling (FIM) requests by constructing prompts and fetching completions from configured local providers.
  - Exports: `InlineCompletionParams`, `requestInlineCompletion`
  - Calls: `./providerDetect`, `./types`
- **modelApi.ts** (130L) — Provides API functions to fetch available models, load new models into memory, and unload them when no longer needed.
  - Exports: `fetchModelsList`, `postLoadModel`, `postUnloadModel`
  - Calls: `./types`, `../../core/config/contextConfig`, `../../core/logging/logger`, `../../core/logging/tracer`, `./providerDetect`
- **ollamaChat.ts** (157L) — Converts internal chat messages to Ollama format and handles streaming or single-shot completions.
  - Exports: `streamOllamaChat`, `completeOllamaOnce`
  - Calls: `./types`, `../../core/config/contextConfigTypes`, `./providerDetect`
- **providerAdapter.ts** (128L) — Defines adapter interfaces for LLM providers and resolves the correct provider implementation based on configuration.
  - Exports: `ProviderCallContext`, `LlmProviderAdapter`, `registerProviderAdapter`, `resolveProviderAdapter`
  - Calls: `./types`, `../../core/config/contextConfigTypes`, `./providerDetect`, `./ollamaChat`, `./sseStreamParser`, `./fimClient`
- **providerDetect.ts** (119L) — Automatically detects the local LLM provider type by analyzing the server URL path patterns.
  - Exports: `LocalProvider`, `ResolvedProvider`, `SafeFetchFn`, `getCachedProvider`, `setCachedProvider`, `mapOpenAiModels`
  - Calls: `./types`, `../../core/config/contextConfigTypes`
- **sseStreamParser.ts** (155L) — Parses Server-Sent Event streams from LLM providers to extract content, tool calls, and usage data.
  - Exports: `readSseChatStream`
  - Calls: `./types`, `../../core/logging/logger`
- **types.ts** (80L) — Declares shared TypeScript interfaces and types for chat messages, tools, models, and agent modes.
  - Exports: `AgentMode`, `MethodologyMode`, `InteractiveDoubt`, `LMStudioModel`, `ToolCallFunction`, `ToolCall`
