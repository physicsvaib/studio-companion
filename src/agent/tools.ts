import * as vscode from 'vscode';
import { exec } from 'child_process';
import { promisify } from 'util';
import { executeGitTool } from './gitTools';
import { executeReadTool } from './readTools';
import { DiffSummary, buildDiffSummary, resolveWorkspaceUri } from './snapshotDiff';

const execAsync = promisify(exec);

export * from './toolSchemas';
export * from './terminalGuardrails';
export * from './snapshotDiff';
export * from './gitTools';

export interface ToolExecutionResult {
  output: string;
  diff?: DiffSummary;
}

export async function executeTool(
  name: string,
  args: Record<string, unknown>
): Promise<ToolExecutionResult> {
  try {
    const readRes = await executeReadTool(name, args);
    if (readRes) return readRes;

    switch (name) {
      case 'create_file': {
        const relPath = String(args.path);
        const uri = resolveWorkspaceUri(relPath);
        let before = '';
        try {
          before = Buffer.from(await vscode.workspace.fs.readFile(uri)).toString('utf8');
        } catch {
          before = '';
        }
        const content = String(args.content ?? '');
        await vscode.workspace.fs.writeFile(uri, Buffer.from(content, 'utf8'));
        return {
          output: `Created/updated ${relPath}`,
          diff: buildDiffSummary(relPath, before, content),
        };
      }

      case 'edit_file': {
        const relPath = String(args.path);
        const uri = resolveWorkspaceUri(relPath);
        const doc = await vscode.workspace.openTextDocument(uri);
        const before = doc.getText();
        const oldText = String(args.oldText ?? '');
        const newText = String(args.newText ?? '');
        const idx = before.indexOf(oldText);
        if (idx === -1) {
          return {
            output: `Error: oldText not found in ${relPath}. Use read_file or replace_lines instead.`,
          };
        }
        const startPos = doc.positionAt(idx);
        const endPos = doc.positionAt(idx + oldText.length);
        const edit = new vscode.WorkspaceEdit();
        edit.replace(uri, new vscode.Range(startPos, endPos), newText);
        await vscode.workspace.applyEdit(edit);
        await doc.save();
        const after = doc.getText();
        return {
          output: `Edited ${relPath}`,
          diff: buildDiffSummary(relPath, before, after),
        };
      }

      case 'replace_lines': {
        const relPath = String(args.path);
        const uri = resolveWorkspaceUri(relPath);
        const doc = await vscode.workspace.openTextDocument(uri);
        const before = doc.getText();
        const startLine = Math.max(1, Number(args.startLine) || 1);
        const endLine = Math.min(doc.lineCount, Number(args.endLine) || startLine);
        const range = new vscode.Range(
          startLine - 1,
          0,
          endLine - 1,
          doc.lineAt(endLine - 1).text.length
        );
        const edit = new vscode.WorkspaceEdit();
        edit.replace(uri, range, String(args.newText ?? ''));
        await vscode.workspace.applyEdit(edit);
        await doc.save();
        const after = doc.getText();
        return {
          output: `Replaced lines ${startLine}-${endLine} in ${relPath}`,
          diff: buildDiffSummary(relPath, before, after),
        };
      }

      case 'run_terminal': {
        const activeUri = vscode.window.activeTextEditor?.document.uri;
        const root = (activeUri ? vscode.workspace.getWorkspaceFolder(activeUri)?.uri.fsPath : undefined) ?? vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
        if (!root) return { output: 'Error: No workspace folder open.' };
        const resolved = resolveTerminalCommandAndCwd(root, args.cwd, String(args.command || ''));
        if (resolved.error || !resolved.cwd || !resolved.command) return { output: resolved.error || 'Tool error: Invalid command.' };
        const output = await runStreamingTerminal(callId, resolved.command, resolved.cwd, onOutput, 45000);
        return { output };
      }

      case 'detect_test_runner':
      case 'run_tests':
      case 'check_build': {
        const activeUri = vscode.window.activeTextEditor?.document.uri;
        const root = (activeUri ? vscode.workspace.getWorkspaceFolder(activeUri)?.uri.fsPath : undefined) ?? vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
        if (!root) return { output: 'Error: No workspace folder open.' };
        return { output: await runTestTool(name, root, args, callId, onOutput) };
      }
      case 'read_range':
      case 'find_references':
      case 'get_definition':
        return { output: await runLspTool(name, args) };
      default: {
        const gitRes = await executeGitTool(name, args);
        if (gitRes) return gitRes;
        return { output: `Unknown tool: ${name}` };
      }
    }
  } catch (err) {
    return { output: `Tool error: ${err instanceof Error ? err.message : String(err)}` };
  }
}
