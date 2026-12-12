import * as vscode from 'vscode';

const RUNNER_TERMINAL_NAME = 'Studio Companion Runner';

let runnerTerminal: vscode.Terminal | undefined;

vscode.window.onDidCloseTerminal((closed) => {
  if (runnerTerminal && closed === runnerTerminal) {
    runnerTerminal = undefined;
  }
});

export function runInSecondaryTerminal(command: string): void {
  const cleaned = command.trim();
  if (!cleaned) return;

  const cwd = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
  if (!runnerTerminal) {
    runnerTerminal = vscode.window.createTerminal({
      name: RUNNER_TERMINAL_NAME,
      cwd,
    });
  }

  runnerTerminal.show(false);
  runnerTerminal.sendText(cleaned, true);
}
