# Directory: src/engine/modes/probe

Intent: Holds 2 module(s) under `src/engine/modes/probe`. Read individual files only when editing them.

- **probeLedger.ts** (62L) — Manages probe ledger data structures including types for phases, entries, and functions to read/write/clear history.
  - Exports: `ProbePhase`, `ProbeEntry`, `ProbeLedger`, `readProbeLedger`, `writeProbeLedger`, `clearProbeLedger`
  - Calls: `../../../core/host/runtimeHost`
- **probeStateMachine.ts** (155L) — Implements the probe state machine host with LLM client integration, tool execution, snapshot management, and logging.
  - Exports: `ProbeMachineHost`, `runProbeStateMachine`
  - Calls: `../../../infra/llm/client`, `../../../tools/tools`, `../../../tools/terminalExec`, `../../../infra/storage/scratchpad`, `../auto/workspaceIndex`, `../../../core/logging/tracer`
