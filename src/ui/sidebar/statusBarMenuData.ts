import * as vscode from 'vscode';

export interface MenuEntry extends vscode.QuickPickItem {
  commandId?: string;
  args?: unknown[];
}

export interface MenuCategory {
  id: string;
  label: string;
  description: string;
  detail: string;
  items: MenuEntry[];
}

export const MENU_CATEGORIES: MenuCategory[] = [
  {
    id: 'chat',
    label: '$(comment-discussion) Chat & Code Actions',
    description: '6 actions',
    detail: 'Open chat, mic toggle, send selection, ask about code, inline edit, shortcuts',
    items: [
      { label: '$(comment-discussion) Open Chat', description: 'Focus Aquarium sidebar', commandId: 'studioCompanion.openChat' },
      { label: '$(selection) Send Selection to Chat', description: 'Attach active editor selection', commandId: 'studioCompanion.attachSelection' },
      { label: '$(question) Ask About Code', description: 'Attach selection & ask a question', commandId: 'studioCompanion.askWithContext' },
      { label: '$(sparkle) Inline Quick Edit', description: 'Ctrl+Alt+K / Cmd+Alt+K', commandId: 'studioCompanion.inlineEdit' },
      { label: '$(mic) Toggle Microphone', description: 'Ctrl+Alt+M / Cmd+Alt+M', commandId: 'studioCompanion.toggleMic' },
      { label: '$(keyboard) Keyboard Shortcuts', description: 'Assign Aquarium shortcuts', commandId: 'studioCompanion.openShortcuts' },
    ],
  },
  {
    id: 'models',
    label: '$(symbol-misc) Models & MCP',
    description: '4 actions',
    detail: 'Default model, fast/small model, refresh models, reload MCP servers',
    items: [
      { label: '$(symbol-misc) Select Default Model', description: 'Pick primary coding model', commandId: 'studioCompanion.selectDefaultModel' },
      { label: '$(zap) Select Fast / Small Model', description: 'Pick small model for chat & routing', commandId: 'studioCompanion.selectFastModel' },
      { label: '$(refresh) Refresh Models', description: 'Reload model list from provider', commandId: 'studioCompanion.refreshModels' },
      { label: '$(plug) Reload MCP Servers', description: 'Reconnect configured MCP servers', commandId: 'studioCompanion.reloadMcp' },
    ],
  },
  {
    id: 'config',
    label: '$(folder-library) Project Configuration & Indexes',
    description: '9 actions',
    detail: 'System prompt, /project_index, /project_read, design guide, ruleset, personas, pipelines, theme, settings',
    items: [
      { label: '$(note) Edit Project System Prompt', description: '.studio_companion/config/system_prompt.md', commandId: 'studioCompanion.editSystemPrompt' },
      { label: '$(list-tree) Build File Index (/project_index)', description: 'Build & open .studio_companion/scratch_pad/project_index/_index.md', commandId: 'studioCompanion.buildProjectFileIndex' },
      { label: '$(map) Index Project (/project_read)', description: 'Build & open .studio_companion/project_pad/_index.md', commandId: 'studioCompanion.indexProject' },
      { label: '$(compass) Edit Project Design Guide', description: '.studio_companion/config/rules.md', commandId: 'studioCompanion.editDesignRules' },
      { label: '$(law) Edit Project Ruleset', description: '.studio_companion/config/ruleset.md', commandId: 'studioCompanion.editRuleset' },
      { label: '$(person-add) Create or Open Persona', description: '.studio_companion/config/personas/', commandId: 'studioCompanion.createPersona' },
      { label: '$(workflow) Create or Open Pipeline', description: '.studio_companion/config/pipelines/', commandId: 'studioCompanion.createPipeline' },
      { label: '$(paintcan) Edit Panel Theme Config', description: '.studio_companion/config/theme_config.json', commandId: 'studioCompanion.editThemeConfig' },
      { label: '$(gear) Open Aquarium Settings', description: 'VS Code extension settings', commandId: 'workbench.action.openSettings', args: ['studioCompanion'] },
    ],
  },
  {
    id: 'diagnostics',
    label: '$(pulse) Logs, Tracing & Diagnostics',
    description: '7 actions',
    detail: 'Logs, Arize Phoenix Trace UI, debug manual, freeze guide, debug reports',
    items: [
      { label: '$(output) Open Logs', description: 'Show Aquarium output channel', commandId: 'studioCompanion.openLogs' },
      { label: '$(pulse) Start Arize Phoenix (Trace UI)', description: 'Launch OTLP trace viewer on :6006', commandId: 'studioCompanion.launchPhoenix' },
      { label: '$(search) Setup / Start SearXNG (Docker)', description: 'Launch unlimited local metasearch on :8080', commandId: 'studioCompanion.setupSearxng' },
      { label: '$(book) Open Debug Manual', description: 'View debugging reference', commandId: 'studioCompanion.openDebugManual' },
      { label: '$(lifebuoy) Troubleshooting & Freeze Guide', description: 'Local model & freeze prevention tips', commandId: 'studioCompanion.troubleshootingGuide' },
      { label: '$(bug) Create Debug Report', description: 'Generate diagnostic report file', commandId: 'studioCompanion.createDebugReport' },
      { label: '$(clippy) Copy Debug Report', description: 'Copy diagnostic report to clipboard', commandId: 'studioCompanion.copyDebugReport' },
    ],
  },
];
