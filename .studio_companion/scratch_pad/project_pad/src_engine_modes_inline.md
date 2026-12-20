# Directory: src/engine/modes/inline

Intent: Holds 4 module(s) under `src/engine/modes/inline`. Read individual files only when editing them.

- **codeActions.ts** (59L) — Defines StudioCodeActionProvider.
  - Exports: `StudioCodeActionProvider`
- **inlineCompletion.ts** (87L) — Defines StudioInlineCompletionProvider.
  - Exports: `StudioInlineCompletionProvider`
  - Calls: `../../../core/config/contextConfigTypes`, `../../../infra/llm/client`, `./inlineContext`
- **inlineContext.ts** (62L) — Defines cleanCompletionText, extractFimContext, requestInlineSuggestion.
  - Exports: `cleanCompletionText`, `extractFimContext`, `requestInlineSuggestion`
  - Calls: `../../../infra/llm/client`, `../../../core/logging/logger`
- **inlineEdit.ts** (86L) — Defines runInlineQuickEdit.
  - Exports: `runInlineQuickEdit`
  - Calls: `../../../infra/llm/client`, `../../../tools/diffProvider`
