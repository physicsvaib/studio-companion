# Directory: src/core/permissions

Intent: Holds 7 module(s) under `src/core/permissions`. Read individual files only when editing them.

- **codeQualityGuard.ts** (28L) — Defines checkFakeTestFile, commentPolicyNote.
  - Exports: `checkFakeTestFile`, `commentPolicyNote`
- **decisionEngine.ts** (93L) — Defines DecisionOutcome, DecisionResult, ToolDecisionContext, DecisionEngine.
  - Exports: `DecisionOutcome`, `DecisionResult`, `ToolDecisionContext`, `DecisionEngine`, `defaultDecisionEngine`
  - Calls: `../host/runtimeHost`, `../../infra/llm/types`, `./permissions`, `./secretGuard`, `./terminalGuardrails`, `../../tools/toolSchemas`
- **fileLimitGuard.ts** (89L) — Defines extractMaxFileLinesLimit, getEffectiveMaxFileLines, checkFileLineLimit, estimateResultingFileLines.
  - Exports: `extractMaxFileLinesLimit`, `getEffectiveMaxFileLines`, `checkFileLineLimit`, `estimateResultingFileLines`, `detectShellFileWrite`
  - Calls: `../host/runtimeHost`, `../config/contextConfigTypes`, `../config/ruleset`
- **permissions.ts** (75L) — Defines extractCommandPrefix, isCommandAlwaysAllowed, allowCommandPrefix.
  - Exports: `extractCommandPrefix`, `isCommandAlwaysAllowed`, `allowCommandPrefix`
  - Calls: `../host/runtimeHost`, `../../infra/storage/workspaceRoot`
- **secretGuard.ts** (41L) — Defines isSensitiveFilePath.
  - Exports: `isSensitiveFilePath`
  - Calls: `../../infra/storage/workspaceRoot`
- **terminalConfig.ts** (94L) — Defines SAFE_PROJECT_PREFIXES, readProjectSafePrefixes, ensureTerminalConfig.
  - Exports: `SAFE_PROJECT_PREFIXES`, `readProjectSafePrefixes`, `ensureTerminalConfig`
  - Calls: `../host/runtimeHost`
- **terminalGuardrails.ts** (62L) — Defines TerminalGuardrailTier, TerminalGuardrailResult, evaluateTerminalCommand.
  - Exports: `TerminalGuardrailTier`, `TerminalGuardrailResult`, `evaluateTerminalCommand`
  - Calls: `./terminalConfig`
