import * as fs from 'fs';
import { getRuntimeHost } from '../core/host/runtimeHost';
import { checkFileLineLimit } from '../core/permissions/fileLimitGuard';
import { isSensitiveFilePath } from '../core/permissions/secretGuard';
import { ensureBuiltinToolPacks } from './builtinPacks';
import { executeGitTool } from './gitTools';
import { runLspTool } from './lspTools';
import { executeReadTool } from './readTools';
import { defaultToolRegistry } from './registry';
import { DiffSummary, resolveWorkspacePath } from './snapshotDiff';
import { resolveTerminalCommandAndCwd } from './terminalCwd';
import { getTerminalTimeoutMs, runStreamingTerminal } from './terminalExec';
import { runTestTool } from './testTools';
import { executeWebTool } from './webTools';
import { commitFileWrite, readBeforeOrEmpty, replaceExactText, spliceLineRange, validateFileTarget } from './toolFileHelpers';
export * from './toolSchemas';
export * from '../core/permissions/terminalGuardrails';
export * from './snapshotDiff';
export * from './gitTools';
export interface ToolExecutionResult {
  output: string;
  diff?: DiffSummary;
}

async function executeBuiltinTool(
  name: string,
  args: Record<string, unknown>,
  callId = '',
  onOutput?: (chunk: string) => void,
): Promise<ToolExecutionResult> {
  const readRes = await executeReadTool(name, args);
  if (readRes) return readRes;

  const relPath = String(args.path ?? args.file_path ?? '').trim();
  if (name === 'create_file') {
    const err = validateFileTarget(relPath) || (isSensitiveFilePath(relPath) ? `Blocked: "${relPath}" is sensitive.` : null);
    if (err) return { output: err };
    if (args.content === undefined && args.text === undefined) return { output: 'Tool error: Missing required "content" argument for create_file.' };
    const before = await readBeforeOrEmpty(resolveWorkspacePath(relPath));
    const content = String(args.content ?? args.text ?? '');
    const limitErr = checkFileLineLimit(relPath, content);
    if (limitErr) return { output: limitErr };
    return commitFileWrite(relPath, before, content, 'Created/updated', true);
  }
  if (name === 'edit_file') {
    const err = validateFileTarget(relPath);
    if (err) return { output: err };
    const before = await fs.promises.readFile(resolveWorkspacePath(relPath), 'utf8').catch(() => null);
    if (before === null) return { output: `Tool error: File "${relPath}" does not exist (reverted or deleted). Use create_file instead of edit_file.` };
    const rawOld = String(args.oldText ?? args.old_text ?? '');
    if (!rawOld) return { output: 'Tool error: Missing required non-empty "oldText" argument for edit_file. Use create_file for new files or replace_lines for line ranges.' };
    const edited = replaceExactText(before, rawOld, String(args.newText ?? args.new_text ?? ''), relPath);
    if (edited.error || edited.after === undefined) return { output: edited.error || 'Error editing file.' };
    const limitErr = checkFileLineLimit(relPath, edited.after);
    if (limitErr) return { output: limitErr };
    return commitFileWrite(relPath, before, edited.after, 'Edited', true);
  }
  if (name === 'replace_lines') {
    const err = validateFileTarget(relPath);
    if (err) return { output: err };
    const before = await fs.promises.readFile(resolveWorkspacePath(relPath), 'utf8').catch(() => null);
    if (before === null) return { output: `Tool error: File "${relPath}" does not exist (reverted or deleted). Use create_file instead of edit_file.` };
    const spliced = spliceLineRange(before, args.startLine ?? args.start_line, args.endLine ?? args.end_line, String(args.newText ?? args.new_text ?? ''));
    const limitErr = checkFileLineLimit(relPath, spliced.after);
    if (limitErr) return { output: limitErr };
    return commitFileWrite(relPath, before, spliced.after, `Replaced lines ${spliced.startLine}-${spliced.endLine} in`);
  }
  if (name === 'run_terminal') {
    const root = getRuntimeHost().getWorkspaceRoot();
    if (!root) return { output: 'Error: No workspace folder open.' };
    const resolved = resolveTerminalCommandAndCwd(root, args.cwd, String(args.command || ''));
    if (resolved.error || !resolved.cwd || !resolved.command) return { output: resolved.error || 'Tool error: Invalid command.' };
    return { output: await runStreamingTerminal(callId, resolved.command, resolved.cwd, onOutput, await getTerminalTimeoutMs()) };
  }
  if (name === 'detect_test_runner' || name === 'run_tests' || name === 'check_build') {
    const root = getRuntimeHost().getWorkspaceRoot();
    if (!root) return { output: 'Error: No workspace folder open.' };
    return { output: await runTestTool(name, root, args, callId, onOutput, await getTerminalTimeoutMs()) };
  }
  if (name === 'read_range' || name === 'find_references' || name === 'get_definition') {
    return { output: await runLspTool(name, args) };
  }
  return (await executeWebTool(name, args)) ?? (await executeGitTool(name, args)) ?? { output: `Unknown tool: ${name}` };
}

export async function executeTool(
  name: string,
  args: Record<string, unknown>,
  callId = '',
  onOutput?: (chunk: string) => void,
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
