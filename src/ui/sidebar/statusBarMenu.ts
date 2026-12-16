import * as vscode from 'vscode';

interface MenuEntry extends vscode.QuickPickItem {
  commandId?: string;
  args?: unknown[];
}

const MENU_ITEMS: MenuEntry[] = [
  { label: 'Chat & Code Actions', kind: vscode.QuickPickItemKind.Separator },
  { label: '$(comment-discussion) Open Chat', description: 'Focus Studio Companion sidebar', commandId: 'studioCompanion.openChat' },
  { label: '$(selection) Send Selection to Chat', description: 'Attach active editor selection', commandId: 'studioCompanion.attachSelection' },
  { label: '$(question) Ask About Code', description: 'Attach selection & ask a question', commandId: 'studioCompanion.askWithContext' },
  { label: '$(sparkle) Inline Quick Edit', description: 'Ctrl+Alt+K / Cmd+Alt+K', commandId: 'studioCompanion.inlineEdit' },

  { label: 'Models & MCP', kind: vscode.QuickPickItemKind.Separator },
  { label: '$(symbol-misc) Select Default Model', description: 'Pick primary coding model', commandId: 'studioCompanion.selectDefaultModel' },
  { label: '$(zap) Select Fast / Small Model', description: 'Pick small model for chat & routing', commandId: 'studioCompanion.selectFastModel' },
  { label: '$(refresh) Refresh Models', description: 'Reload model list from provider', commandId: 'studioCompanion.refreshModels' },
  { label: '$(plug) Reload MCP Servers', description: 'Reconnect configured MCP servers', commandId: 'studioCompanion.reloadMcp' },

  { label: 'Project Configuration', kind: vscode.QuickPickItemKind.Separator },
  { label: '$(note) Edit Project System Prompt', description: '.studio_companion/config/system_prompt.md', commandId: 'studioCompanion.editSystemPrompt' },
  { label: '$(list-tree) Build File Index (/project_index)', description: 'Build & open .studio_companion/scratch_pad/project_index/_index.md', commandId: 'studioCompanion.buildProjectFileIndex' },
  { label: '$(map) Index Project (/project_read)', description: 'Build & open .studio_companion/project_pad/_index.md', commandId: 'studioCompanion.indexProject' },
  { label: '$(compass) Edit Project Design Guide', description: '.studio_companion/config/rules.md', commandId: 'studioCompanion.editDesignRules' },
  { label: '$(law) Edit Project Ruleset', description: '.studio_companion/config/ruleset.md', commandId: 'studioCompanion.editRuleset' },
  { label: '$(person-add) Create or Open Persona', description: '.studio_companion/config/personas/', commandId: 'studioCompanion.createPersona' },
  { label: '$(workflow) Create or Open Pipeline', description: '.studio_companion/config/pipelines/', commandId: 'studioCompanion.createPipeline' },
  { label: '$(paintcan) Edit Panel Theme Config', description: '.studio_companion/config/theme_config.json', commandId: 'studioCompanion.editThemeConfig' },
  { label: '$(gear) Open Studio Companion Settings', description: 'VS Code extension settings', commandId: 'workbench.action.openSettings', args: ['studioCompanion'] },

  { label: 'Logs, Tracing & Diagnostics', kind: vscode.QuickPickItemKind.Separator },
  { label: '$(output) Open Logs', description: 'Show Studio Companion output channel', commandId: 'studioCompanion.openLogs' },
  { label: '$(pulse) Start Arize Phoenix (Trace UI)', description: 'Launch OTLP trace viewer on :6006', commandId: 'studioCompanion.launchPhoenix' },
  { label: '$(book) Open Debug Manual', description: 'View debugging reference', commandId: 'studioCompanion.openDebugManual' },
  { label: '$(lifebuoy) Troubleshooting & Freeze Guide', description: 'Local model & freeze prevention tips', commandId: 'studioCompanion.troubleshootingGuide' },
  { label: '$(bug) Create Debug Report', description: 'Generate diagnostic report file', commandId: 'studioCompanion.createDebugReport' },
  { label: '$(clippy) Copy Debug Report', description: 'Copy diagnostic report to clipboard', commandId: 'studioCompanion.copyDebugReport' },
];

export async function showStudioCompanionQuickMenu(): Promise<void> {
  const picked = await vscode.window.showQuickPick(MENU_ITEMS, {
    title: 'Studio Companion',
    placeHolder: 'Choose an action, model, config, or diagnostic tool...',
    matchOnDescription: true,
  });
  if (!picked?.commandId) return;
  await vscode.commands.executeCommand(picked.commandId, ...(picked.args ?? []));
}

export function createStudioCompanionStatusBar(): vscode.Disposable {
  const item = vscode.window.createStatusBarItem('studioCompanion.menu', vscode.StatusBarAlignment.Right, 100);
  item.text = '$(sparkle) Studio Companion';
  item.tooltip = 'Studio Companion — Click for all commands, models, config & diagnostics';
  item.command = 'studioCompanion.openQuickMenu';
  item.show();
  return item;
}
