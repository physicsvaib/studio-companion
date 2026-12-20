# Directory: src/engine/modes/udd

Intent: Holds 5 module(s) under `src/engine/modes/udd`. Read individual files only when editing them.

- **peerCommentary.ts** (58L) — Defines isPeerMode, formatPeerToolCommentary, createPeerToolFilter.
  - Exports: `isPeerMode`, `formatPeerToolCommentary`, `createPeerToolFilter`
  - Calls: `../../../infra/llm/types`
- **uddLedger.ts** (68L) — Defines UddConceptEntry, readUddLedger, updateUddLedger, getSolidConcepts.
  - Exports: `UddConceptEntry`, `readUddLedger`, `updateUddLedger`, `getSolidConcepts`, `formatUddLedgerDigest`
- **uddPrompt.ts** (67L) — Defines UddCheckItem, UddTerrain, isConfusionSignal, buildUddModeNote.
  - Exports: `UddCheckItem`, `UddTerrain`, `isConfusionSignal`, `buildUddModeNote`, `buildUddGuidanceBlock`, `buildUddDecomposePrompt`
- **uddStateMachine.ts** (67L) — Defines NOT_SURE_OPTION, UddAskAnswer, UddMachineDeps, UddMachineResult.
  - Exports: `NOT_SURE_OPTION`, `UddAskAnswer`, `UddMachineDeps`, `UddMachineResult`, `runUddStateMachine`
  - Calls: `../../../infra/llm/client`, `./uddLedger`, `./uddPrompt`, `./uddTerrain`
- **uddTerrain.ts** (51L) — Defines parseUddTerrain, formatTerrainBrief.
  - Exports: `parseUddTerrain`, `formatTerrainBrief`
  - Calls: `./uddPrompt`
