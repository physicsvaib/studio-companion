import * as fs from 'fs';
import * as path from 'path';
import { getRuntimeHost } from '../core/host/runtimeHost';
import { readContextConfig } from '../core/config/contextConfig';
import { DEFAULT_TERMINAL_TIMEOUT_SECONDS, resolveClampedInt } from '../core/config/contextConfigTypes';
import { executeGitTool } from './gitTools';
import { runLspTool } from './lspTools';
import { executeReadTool } from './readTools';
import { defaultToolRegistry } from './registry';
import { ensureBuiltinToolPacks } from './builtinPacks';
import { checkFileLineLimit } from '../core/permissions/fileLimitGuard';
import { checkFakeTestFile, commentPolicyNote } from '../core/permissions/codeQualityGuard';
import { isSensitiveFilePath } from '../core/permissions/secretGuard';
import { DiffSummary, buildDiffSummary, resolveWorkspacePath } from './snapshotDiff';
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
  const hostVal = getRuntimeHost().getSetting<number>('terminalTimeoutSeconds');
  return resolveClampedInt(cfg.terminal_timeout_seconds, hostVal, DEFAULT_TERMINAL_TIMEOUT_SECONDS, 5, 600) * 1000;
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
      const fullPath = resolveWorkspacePath(relPath);
      let before = '';
      try { before = await fs.promises.readFile(fullPath, 'utf8'); } catch { before = ''; }
      await fs.promises.mkdir(path.dirname(fullPath), { recursive: true });
      const content = String(args.content ?? args.text ?? '');
      const fakeErr = checkFakeTestFile(relPath, content);
      if (fakeErr) return { output: fakeErr };
      const limitErr = checkFileLineLimit(relPath, content);
      if (limitErr) return { output: limitErr };
      await fs.promises.writeFile(fullPath, content, 'utf8');
      return { output: `Created/updated ${relPath}${commentPolicyNote(relPath, content)}`, diff: buildDiffSummary(relPath, before, content) };
    }
    case 'edit_file': {
      if (!relPath) return { output: 'Tool error: Missing required "path" argument.' };
      if (isSensitiveFilePath(relPath)) return { output: `Blocked: "${relPath}" is a protected secret/sensitive file.` };
      const fullPath = resolveWorkspacePath(relPath);
      const before = await fs.promises.readFile(fullPath, 'utf8');
      const rawOld = String(args.oldText ?? args.old_text ?? '');
      if (!rawOld) return { output: 'Tool error: Missing required non-empty "oldText" argument for edit_file. Use create_file for new files or replace_lines for line ranges.' };
      const newText = String(args.newText ?? args.new_text ?? '');
      const matchOld = before.includes(rawOld) ? rawOld : (before.includes('\r\n') && before.includes(rawOld.replace(/\n/g, '\r\n')) ? rawOld.replace(/\n/g, '\r\n') : '');
      const idx = matchOld ? before.indexOf(matchOld) : -1;
      if (idx === -1) return { output: `Error: oldText not found in ${relPath} (${before.split('\n').length} lines). Use read_file to inspect exact lines or replace_lines instead.` };
      const after = before.slice(0, idx) + newText + before.slice(idx + matchOld.length);
      const fakeErr = checkFakeTestFile(relPath, after);
      if (fakeErr) return { output: fakeErr };
      const limitErr = checkFileLineLimit(relPath, after);
      if (limitErr) return { output: limitErr };
      await fs.promises.writeFile(fullPath, after, 'utf8');
      return { output: `Edited ${relPath}${commentPolicyNote(relPath, after)}`, diff: buildDiffSummary(relPath, before, after) };
    }
    case 'replace_lines': {
      if (!relPath) return { output: 'Tool error: Missing required "path" argument.' };
      if (isSensitiveFilePath(relPath)) return { output: `Blocked: "${relPath}" is a protected secret/sensitive file.` };
      const fullPath = resolveWorkspacePath(relPath);
      const before = await fs.promises.readFile(fullPath, 'utf8');
      const lines = before.split('\n');
      const startLine = Math.min(lines.length, Math.max(1, Number(args.startLine ?? args.start_line) || 1));
      const endLine = Math.max(startLine, Math.min(lines.length, Number(args.endLine ?? args.end_line) || startLine));
      const replacement = String(args.newText ?? args.new_text ?? '').split('\n');
      lines.splice(startLine - 1, endLine - startLine + 1, ...replacement);
      const after = lines.join('\n');
      const limitErr = checkFileLineLimit(relPath, after);
      if (limitErr) return { output: limitErr };
      await fs.promises.writeFile(fullPath, after, 'utf8');
      return { output: `Replaced lines ${startLine}-${endLine} in ${relPath}${commentPolicyNote(relPath, after)}`, diff: buildDiffSummary(relPath, before, after) };
    }
    case 'run_terminal': {
      const root = getRuntimeHost().getWorkspaceRoot();
      if (!root) return { output: 'Error: No workspace folder open.' };
      const resolved = resolveTerminalCommandAndCwd(root, args.cwd, String(args.command || ''));
      if (resolved.error || !resolved.cwd || !resolved.command) return { output: resolved.error || 'Tool error: Invalid command.' };
      return { output: await runStreamingTerminal(callId, resolved.command, resolved.cwd, onOutput, await getTerminalTimeoutMs()) };
    }
    case 'detect_test_runner':
    case 'run_tests':
    case 'check_build': {
      const root = getRuntimeHost().getWorkspaceRoot();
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
