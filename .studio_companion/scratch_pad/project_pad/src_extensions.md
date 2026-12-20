# Directory: src/extensions

Intent: Holds 4 module(s) under `src/extensions`. Read individual files only when editing them.

- **extensionRegistry.ts** (49L) — Defines SlashCommandExtension, StudioExtension, ExtensionRegistry, extensionRegistry.
  - Exports: `SlashCommandExtension`, `StudioExtension`, `ExtensionRegistry`, `extensionRegistry`
  - Calls: `../tools/registry`
- **promptsLoader.ts** (82L) — Defines PromptTemplate, ensureStarterPrompt, listPromptTemplates, tryExpandPromptTemplate.
  - Exports: `PromptTemplate`, `ensureStarterPrompt`, `listPromptTemplates`, `tryExpandPromptTemplate`
  - Calls: `../infra/storage/workspaceRoot`, `../infra/storage/companionPaths`
- **skillParser.ts** (52L) — Defines SkillDefinition, parseFrontmatter, readSkillFromEntry.
  - Exports: `SkillDefinition`, `parseFrontmatter`, `readSkillFromEntry`
- **skillsLoader.ts** (82L) — Defines ensureStarterSkill, listSkills, resolveSkillsForPrompt.
  - Exports: `ensureStarterSkill`, `listSkills`, `resolveSkillsForPrompt`
  - Calls: `../infra/storage/workspaceRoot`, `../infra/storage/companionPaths`, `./skillParser`
