# Directory: src/engine/modes/inline

Intent: Holds 3 module(s) under `src/engine/modes/inline`. Read individual files only when editing them.

- **codeActions.ts** (59L) — Implements a VS Code code action provider that offers quick fixes and refactoring suggestions based on diagnostic contexts.
  - Exports: `StudioCodeActionProvider`
- **inlineCompletion.ts** (125L) — Provides inline code completion functionality by cleaning LLM responses and integrating with the VS Code extension API.
  - Exports: `cleanCompletionText`, `StudioInlineCompletionProvider`
  - Calls: `../../../infra/llm/client`, `../../../core/config/contextConfigTypes`, `../../../core/logging/logger`
- **inlineEdit.ts** (86L) — Runs inline quick edit by validating model selection and invoking the LLM client with a diff provider.
  - Exports: `runInlineQuickEdit`
  - Calls: `../../../infra/llm/client`, `../../../tools/diffProvider`
