# Directory: src/personas

Intent: Holds 4 module(s) under `src/personas`. Read individual files only when editing them.

- **personaParser.ts** (64L) — Defines persona information interfaces and provides metadata parsing logic.
  - Exports: `PersonaInfo`, `ActivePersona`, `parsePersonaMetadata`
  - Calls: `./personaPolicy`, `./starterPersonas`
- **personaPolicy.ts** (73L) — Defines tool access policies and implements glob pattern matching for path validation.
  - Exports: `PersonaToolPolicy`, `matchesGlobPattern`, `isPathAllowedByGlobs`, `checkPersonaToolPolicy`
- **personas.ts** (136L) — Manages persona directory paths, validates file locations, and lists available personas.
  - Exports: `getPersonasDirPath`, `isPersonaFilePath`, `ensurePersonasDir`, `listPersonas`, `getPersonaById`, `resolvePersonaFromPrompt`
  - Calls: `../core/host/runtimeHost`, `../core/logging/logger`, `./personaParser`
- **starterPersonas.ts** (88L) — Exports a collection of default persona definitions with their associated prompts.
  - Exports: `STARTER_PERSONAS`
