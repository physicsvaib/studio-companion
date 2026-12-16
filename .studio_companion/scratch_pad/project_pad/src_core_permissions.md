# Directory: src/core/permissions

Intent: Holds 5 module(s) under `src/core/permissions`. Read individual files only when editing them.

- **decisionEngine.ts** (93L) — Evaluates tool execution requests against security rules to determine whether to allow, deny, ask, or escalate decisions.
  - Exports: `DecisionOutcome`, `DecisionResult`, `ToolDecisionContext`, `DecisionEngine`, `defaultDecisionEngine`
  - Calls: `../host/runtimeHost`, `../../infra/llm/types`, `./permissions`, `./secretGuard`, `./terminalGuardrails`, `../../tools/toolSchemas`
- **fileLimitGuard.ts** (89L) — Parses configuration to extract file line limits and checks if specific file operations exceed these safety thresholds.
  - Exports: `extractMaxFileLinesLimit`, `getEffectiveMaxFileLines`, `checkFileLineLimit`, `estimateResultingFileLines`, `detectShellFileWrite`
  - Calls: `../host/runtimeHost`, `../config/contextConfigTypes`, `../config/ruleset`
- **permissions.ts** (75L) — Reads a permissions configuration file to identify allowed command prefixes and determine if commands are always permitted.
  - Exports: `extractCommandPrefix`, `isCommandAlwaysAllowed`, `allowCommandPrefix`
  - Calls: `../host/runtimeHost`, `../../infra/storage/workspaceRoot`
- **secretGuard.ts** (41L) — Identifies sensitive file paths using regex patterns and optional user-defined ignore configurations.
  - Exports: `isSensitiveFilePath`
  - Calls: `../../infra/storage/workspaceRoot`
- **terminalGuardrails.ts** (154L) — Categorizes terminal commands into safe, approval-required, or escalation tiers based on command prefixes.
  - Exports: `TerminalGuardrailTier`, `TerminalGuardrailResult`, `evaluateTerminalCommand`, `ensureTerminalConfig`
  - Calls: `../host/runtimeHost`
