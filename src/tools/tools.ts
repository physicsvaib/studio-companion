import * as vscode from 'vscode';
import { readContextConfig } from '../core/config/contextConfig';
import { DEFAULT_TERMINAL_TIMEOUT_SECONDS, resolveClampedInt } from '../core/config/contextConfigTypes';
import { executeGitTool } from './gitTools';
import { runLspTool } from './lspTools';
import { executeReadTool } from './readTools';
import { defaultToolRegistry } from './registry';
import { ensureBuiltinToolPacks } from './builtinPacks';
import { isSensitiveFilePath } from '../core/permissions/secretGuard';
import { DiffSummary, buildDiffSummary, resolveWorkspaceUri } from './snapshotDiff';
import { resolveTerminalCommandAndCwd } from './terminalCwd';
import { runStreamingTerminal } from './terminalExec';
import { runTestTool } from './testTools';

export * from './toolSchemas';
export * from '../core/permissions/terminalGuardrails';
export * from './snapshotDiff';
export * from './gitTools';

export interface ToolExecutionResult {
  output: string;
  diff?: DiffSummary;
}

async function getTerminalTimeoutMs(): Promise<number> {
  const cfg = await readContextConfig();
  const vsVal = vscode.workspace.getConfiguration('studioCompanion').get<number>('terminalTimeoutSeconds');
  return resolveClampedInt(cfg.terminal_timeout_seconds, vsVal, DEFAULT_TERMINAL_TIMEOUT_SECONDS, 5, 600) * 1000;
}

async function executeBuiltinTool(
  name: string,
  args: Record<string, unknown>,
  callId = '',
  onOutput?: (chunk: string) => void
): Promise<ToolExecutionResult> {
  const readRes = await executeReadTool(name, args);
  if (readRes) return readRes;

  const relPath = String(args.path ?? args.file_path ?? '').trim();
  switch (name) {
    case 'create_file': {
      if (!relPath) return { output: 'Tool error: Missing required "path" argument.' };
      if (isSensitiveFilePath(relPath)) return { output: `Blocked: "${relPath}" is a protected secret/sensitive file.` };
      if (args.content === undefined && args.text === undefined) return { output: 'Tool error: Missing required "content" argument for create_file.' };
      const uri = resolveWorkspaceUri(relPath);
      let before = '';
      try { before = Buffer.from(await vscode.workspace.fs.readFile(uri)).toString('utf8'); } catch { before = ''; }
      try { await vscode.workspace.fs.createDirectory(vscode.Uri.joinPath(uri, '..')); } catch { /* ignore */ }
      const content = String(args.content ?? args.text ?? '');
      await vscode.workspace.fs.writeFile(uri, Buffer.from(content, 'utf8'));
      return { output: `Created/updated ${relPath}`, diff: buildDiffSummary(relPath, before, content) };
    }
    case 'edit_file': {
      if (!relPath) return { output: 'Tool error: Missing required "path" argument.' };
      if (isSensitiveFilePath(relPath)) return { output: `Blocked: "${relPath}" is a protected secret/sensitive file.` };
      const uri = resolveWorkspaceUri(relPath);
      const doc = await vscode.workspace.openTextDocument(uri);
      const before = doc.getText();
      const rawOld = String(args.oldText ?? args.old_text ?? '');
      const newText = String(args.newText ?? args.new_text ?? '');
      const matchOld = before.includes(rawOld) ? rawOld : (before.includes('\r\n') && before.includes(rawOld.replace(/\n/g, '\r\n')) ? rawOld.replace(/\n/g, '\r\n') : '');
      const idx = matchOld ? before.indexOf(matchOld) : -1;
      if (idx === -1) return { output: `Error: oldText not found in ${relPath}. Use read_file or replace_lines instead.` };
      const edit = new vscode.WorkspaceEdit();
      edit.replace(uri, new vscode.Range(doc.positionAt(idx), doc.positionAt(idx + matchOld.length)), newText);
      await vscode.workspace.applyEdit(edit);
      await doc.save();
      return { output: `Edited ${relPath}`, diff: buildDiffSummary(relPath, before, doc.getText()) };
    }
    case 'replace_lines': {
      if (!relPath) return { output: 'Tool error: Missing required "path" argument.' };
      if (isSensitiveFilePath(relPath)) return { output: `Blocked: "${relPath}" is a protected secret/sensitive file.` };
      const uri = resolveWorkspaceUri(relPath);
      const doc = await vscode.workspace.openTextDocument(uri);
      const before = doc.getText();
      const startLine = Math.min(doc.lineCount, Math.max(1, Number(args.startLine ?? args.start_line) || 1));
      const endLine = Math.max(startLine, Math.min(doc.lineCount, Number(args.endLine ?? args.end_line) || startLine));
      const range = new vscode.Range(startLine - 1, 0, endLine - 1, doc.lineAt(endLine - 1).text.length);
      const edit = new vscode.WorkspaceEdit();
      edit.replace(uri, range, String(args.newText ?? args.new_text ?? ''));
      await vscode.workspace.applyEdit(edit);
      await doc.save();
      return { output: `Replaced lines ${startLine}-${endLine} in ${relPath}`, diff: buildDiffSummary(relPath, before, doc.getText()) };
    }
    case 'run_terminal': {
      const activeUri = vscode.window.activeTextEditor?.document.uri;
      const root = (activeUri ? vscode.workspace.getWorkspaceFolder(activeUri)?.uri.fsPath : undefined) ?? vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
      if (!root) return { output: 'Error: No workspace folder open.' };
      const resolved = resolveTerminalCommandAndCwd(root, args.cwd, String(args.command || ''));
      if (resolved.error || !resolved.cwd || !resolved.command) return { output: resolved.error || 'Tool error: Invalid command.' };
      return { output: await runStreamingTerminal(callId, resolved.command, resolved.cwd, onOutput, await getTerminalTimeoutMs()) };
    }
    case 'detect_test_runner':
    case 'run_tests':
    case 'check_build': {
      const activeUri = vscode.window.activeTextEditor?.document.uri;
      const root = (activeUri ? vscode.workspace.getWorkspaceFolder(activeUri)?.uri.fsPath : undefined) ?? vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
      if (!root) return { output: 'Error: No workspace folder open.' };
      return { output: await runTestTool(name, root, args, callId, onOutput, await getTerminalTimeoutMs()) };
    }
    case 'read_range':
    case 'find_references':
    case 'get_definition':
      return { output: await runLspTool(name, args) };
    default:
      return (await executeGitTool(name, args)) ?? { output: `Unknown tool: ${name}` };
  }
}

export async function executeTool(
  name: string, args: Record<string, unknown>, callId = '', onOutput?: (chunk: string) => void
): Promise<ToolExecutionResult> {
  try {
    ensureBuiltinToolPacks((toolName, nArgs, ctx) => executeBuiltinTool(toolName, nArgs, ctx?.callId || '', ctx?.onOutput));
    const entry = defaultToolRegistry.get(name);
    if (entry) return await entry.handler(args, { callId, onOutput });
    return await executeBuiltinTool(name, args, callId, onOutput);
  } catch (err) {
    return { output: `Tool error: ${err instanceof Error ? err.message : String(err)}` };
  }
}
