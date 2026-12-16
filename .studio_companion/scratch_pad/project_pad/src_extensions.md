# Directory: src/extensions

Intent: Holds 3 module(s) under `src/extensions`. Read individual files only when editing them.

- **extensionRegistry.ts** (49L) — Manages registration of studio extensions and slash commands using maps to store extension details and command handlers.
  - Exports: `SlashCommandExtension`, `StudioExtension`, `ExtensionRegistry`, `extensionRegistry`
  - Calls: `../tools/registry`
- **promptsLoader.ts** (82L) — Loads prompt templates from storage, defines their structure, and provides utilities to list or expand them.
  - Exports: `PromptTemplate`, `ensureStarterPrompt`, `listPromptTemplates`, `tryExpandPromptTemplate`
  - Calls: `../infra/storage/workspaceRoot`, `../infra/storage/companionPaths`
- **skillsLoader.ts** (120L) — Defines SkillDefinition interface and exports functions to load, resolve, and list AI skills from the workspace.
  - Exports: `SkillDefinition`, `ensureStarterSkill`, `listSkills`, `resolveSkillsForPrompt`
  - Calls: `../infra/storage/workspaceRoot`, `../infra/storage/companionPaths`
