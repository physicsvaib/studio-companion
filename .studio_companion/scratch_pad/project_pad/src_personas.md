# Directory: src/personas

Intent: Holds 7 module(s) under `src/personas`. Read individual files only when editing them.

- **personaDir.ts** (44L) — Defines ensurePersonasDir, refreshStarterPersonas.
  - Exports: `ensurePersonasDir`, `refreshStarterPersonas`
  - Calls: `../core/logging/logger`, `./personaParser`, `./personas`
- **personaParser.ts** (64L) — Defines PersonaInfo, ActivePersona, parsePersonaMetadata.
  - Exports: `PersonaInfo`, `ActivePersona`, `parsePersonaMetadata`
  - Calls: `./personaPolicy`, `./starterPersonas`
- **personaPolicy.ts** (73L) — Defines PersonaToolPolicy, matchesGlobPattern, isPathAllowedByGlobs, checkPersonaToolPolicy.
  - Exports: `PersonaToolPolicy`, `matchesGlobPattern`, `isPathAllowedByGlobs`, `checkPersonaToolPolicy`
- **personaResolver.ts** (87L) — Defines resolvePersonaFromPrompt.
  - Exports: `resolvePersonaFromPrompt`
  - Calls: `../core/logging/logger`, `./personaParser`
- **personas.ts** (74L) — Defines getPersonasDirPath, isPersonaFilePath, listPersonas, getPersonaById.
  - Exports: `getPersonasDirPath`, `isPersonaFilePath`, `listPersonas`, `getPersonaById`, `resolvePersonaFromPrompt`
  - Calls: `../core/host/runtimeHost`, `../core/logging/logger`, `./personaParser`, `./personaDir`, `./personaResolver`
- **starterPersonaRules.ts** (16L) — Defines ZERO_COMMENT_RULE, TESTER_SHARED_RULES, DEV_SHARED_RULES.
  - Exports: `ZERO_COMMENT_RULE`, `TESTER_SHARED_RULES`, `DEV_SHARED_RULES`
- **starterPersonas.ts** (91L) — Defines STARTER_PERSONAS.
  - Exports: `STARTER_PERSONAS`
  - Calls: `./starterPersonaRules`
