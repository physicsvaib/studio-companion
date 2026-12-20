# Directory: src/engine/modes/probe

Intent: Holds 3 module(s) under `src/engine/modes/probe`. Read individual files only when editing them.

- **probeLedger.ts** (62L) — Defines ProbePhase, ProbeEntry, ProbeLedger, readProbeLedger.
  - Exports: `ProbePhase`, `ProbeEntry`, `ProbeLedger`, `readProbeLedger`, `writeProbeLedger`, `clearProbeLedger`
  - Calls: `../../../core/host/runtimeHost`
- **probeStateMachine.ts** (100L) — Defines ProbeMachineHost, runProbeStateMachine.
  - Exports: `ProbeMachineHost`, `runProbeStateMachine`
  - Calls: `../../../core/logging/tracer`, `../../../core/permissions/fileLimitGuard`, `../../../infra/llm/client`, `../../../infra/storage/scratchpad`, `../../../tools/terminalExec`, `../../../tools/tools`
- **probeSteps.ts** (100L) — Defines RawProbePlan, RawAdaptDecision, isProbeActionError, formatProbeOutcomeDetail.
  - Exports: `RawProbePlan`, `RawAdaptDecision`, `isProbeActionError`, `formatProbeOutcomeDetail`, `parseJsonBlock`, `readCandidateSnippets`
  - Calls: `../../../tools/terminalExec`, `../../../tools/tools`
