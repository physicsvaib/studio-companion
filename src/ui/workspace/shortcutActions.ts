import * as vscode from 'vscode';
import type { SidebarProvider } from '../sidebar/SidebarProvider';

export function registerAquariumShortcutCommands(provider: SidebarProvider): vscode.Disposable[] {
  const focusChat = () => vscode.commands.executeCommand('studioCompanion.chatView.focus');
  return [
    vscode.commands.registerCommand('studioCompanion.toggleMic', async () => {
      await focusChat();
      await provider.toggleMic();
    }),
    vscode.commands.registerCommand('studioCompanion.startMic', async () => {
      await focusChat();
      await provider.startMic();
    }),
    vscode.commands.registerCommand('studioCompanion.stopMic', () => provider.stopMic()),
    vscode.commands.registerCommand('studioCompanion.newChat', async () => {
      await focusChat();
      provider.newChatSession();
    }),
    vscode.commands.registerCommand('studioCompanion.stopGeneration', () => provider.stopActiveRun()),
    vscode.commands.registerCommand('studioCompanion.openShortcuts', () =>
      vscode.commands.executeCommand('workbench.action.openGlobalKeybindings', 'Aquarium')
    ),
    vscode.commands.registerCommand('studioCompanion.toggleInlineAutocomplete', async () => {
      const cfg = vscode.workspace.getConfiguration('studioCompanion');
      const next = !cfg.get<boolean>('enableInlineAutocomplete', false);
      await cfg.update('enableInlineAutocomplete', next, vscode.ConfigurationTarget.Global);
      void vscode.window.showInformationMessage(`Aquarium: Inline Autocomplete ${next ? 'enabled' : 'disabled'}.`);
    }),
  ];
}
