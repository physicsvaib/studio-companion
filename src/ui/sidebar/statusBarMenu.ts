import * as vscode from 'vscode';
import { buildAllCommandsItems, pickMenuCategory, pickMenuEntry, stripCodicon } from './statusBarQuickPick';

export async function showStudioCompanionQuickMenu(): Promise<void> {
  while (true) {
    const choice = await pickMenuCategory();
    if (!choice) return;

    const outcome =
      choice === 'all'
        ? await pickMenuEntry(
            'Aquarium — All Commands',
            'Type to filter all commands (click ← to go back)...',
            buildAllCommandsItems(),
          )
        : await pickMenuEntry(
            `Aquarium — ${stripCodicon(choice.label)}`,
            'Choose an action (click ← to go back)...',
            choice.items,
          );

    if (outcome === 'done') return;
  }
}

export function createStudioCompanionStatusBar(): vscode.Disposable {
  const item = vscode.window.createStatusBarItem('studioCompanion.menu', vscode.StatusBarAlignment.Right, 100);
  item.text = '$(diamond) Aquarium';
  item.tooltip = 'Aquarium — Click for categorized commands, models, config & diagnostics';
  item.command = 'studioCompanion.openQuickMenu';
  item.show();
  return item;
}
