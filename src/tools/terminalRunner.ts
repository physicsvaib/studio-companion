import * as vscode from 'vscode';
import { getActiveWorkspaceRootPath } from '../infra/storage/workspaceRoot';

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

  const cwd = getActiveWorkspaceRootPath();
  if (!runnerTerminal) {
    runnerTerminal = vscode.window.createTerminal({
      name: RUNNER_TERMINAL_NAME,
      cwd,
    });
  }

  runnerTerminal.show(false);
  runnerTerminal.sendText(cleaned, true);
}
