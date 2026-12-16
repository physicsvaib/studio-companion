import * as vscode from 'vscode';
import { RuntimeHost } from '../../core/host/runtimeHost';
import { DiffContentProvider } from '../../tools/diffProvider';
import { createVscodeEditorHost } from './vscodeEditorHost';

export function createVscodeRuntimeHost(outputChannel: vscode.OutputChannel, diffProvider?: DiffContentProvider): RuntimeHost {
  return {
    getWorkspaceRoot(): string | undefined {
      const activeUri = vscode.window.activeTextEditor?.document.uri;
      if (activeUri) {
        const folder = vscode.workspace.getWorkspaceFolder(activeUri);
        if (folder) return folder.uri.fsPath;
      }
      return vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
    },
    getSetting<T>(key: string, defaultValue?: T): T | undefined {
      const cfg = vscode.workspace.getConfiguration('studioCompanion');
      return defaultValue === undefined ? cfg.get<T>(key) : cfg.get<T>(key, defaultValue);
    },
    async updateSetting(key: string, value: unknown): Promise<void> {
      await vscode.workspace.getConfiguration('studioCompanion').update(key, value, vscode.ConfigurationTarget.Global);
    },
    log(_level, line) {
      outputChannel.appendLine(line);
    },
    showLogs() {
      outputChannel.show(true);
    },
    notifyError(message, actionLabel, onAction) {
      if (actionLabel && onAction) {
        void vscode.window.showErrorMessage(`Studio Companion — ${message}`, actionLabel).then((picked) => {
          if (picked === actionLabel) onAction();
        });
      } else {
        void vscode.window.showErrorMessage(`Studio Companion — ${message}`);
      }
    },
    editor: createVscodeEditorHost(diffProvider),
  };
}
