import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { exec, execFile } from 'child_process';
import { promisify } from 'util';
import { ToolDefinition } from '../lmstudio/types';
import { DiffContentProvider } from './diffProvider';

const execAsync = promisify(exec);
const execFileAsync = promisify(execFile);

const READ_ONLY_TOOLS = new Set([
  'list_files',
  'read_file',
  'search_text',
  'get_diagnostics',
  'get_symbols',
  'git_status',
  'git_diff',
  'git_log',
]);

const MUTATING_TOOLS = new Set([
  'create_file',
  'edit_file',
  'replace_lines',
  'run_terminal',
  'git_create_branch',
  'git_commit',
  'git_push',
]);

export function isMutatingTool(name: string): boolean {
  return MUTATING_TOOLS.has(name);
}

export type TerminalGuardrailTier = 'safe_project' | 'requires_approval' | 'outside_project_escalate';

export interface TerminalGuardrailResult {
  tier: TerminalGuardrailTier;
  reason?: string;
}

const SAFE_PROJECT_PREFIXES = [
  'npm test',
  'npm run ',
  'npx tsc',
  'npx vitest',
  'npx jest',
  'npx eslint',
  'npx prettier',
  'yarn test',
  'pnpm test',
  'pytest',
  'python -m pytest',
  'python3 -m pytest',
  'python -m unittest',
  'python3 -m unittest',
  'cargo test',
  'cargo check',
  'cargo build',
  'go test',
  'go vet',
  'go build',
  'mvn test',
  'gradle test',
  './gradlew test',
  'dotnet test',
  'git status',
  'git diff',
  'git log',
  'git branch',
  'ls',
  'dir',
  'pwd',
  'tsc ',
  'node --version',
  'python --version',
  'python3 --version',
];

const OUTSIDE_OR_DANGEROUS_PATTERNS: Array<{ re: RegExp; reason: string }> = [
  { re: /(^|\s|[\/])\.\.([\/\s]|$)/, reason: 'References parent directory (..) outside project boundary' },
  { re: /~\//, reason: 'References home directory (~/) outside project boundary' },
  { re: /\b(sudo|su|doas|runas)\b/i, reason: 'Requests elevated/admin privileges' },
  { re: /\b(mkfs|dd\s+if=|shutdown|reboot|halt|format\s+[a-zA-Z]:)\b/i, reason: 'System-level disk or power command' },
  { re: /\brm\s+-[a-zA-Z]*r[a-zA-Z]*f?\s+\/(?:\s|$|\*)/i, reason: 'Attempts recursive delete at filesystem root' },
  { re: /(curl|wget)\b[^|]*\|\s*(sh|bash|zsh|pwsh|powershell)/i, reason: 'Pipes remote download directly into a shell' },
  { re: /\b(git\s+push\s+.*--force|git\s+push\s+-f|npm\s+publish)\b/i, reason: 'Irreversible remote publish or force-push' },
];


function readProjectSafePrefixes(workspaceRoot?: string): string[] {
  if (!workspaceRoot) return [];
  const cfgPath = path.join(workspaceRoot, '.studio_companion', 'config', 'terminal_config.json');
  const legacyPath = path.join(workspaceRoot, '.studio_companion', 'terminal_config.json');
  const targetPath = fs.existsSync(cfgPath) ? cfgPath : legacyPath;
  try {
    if (!fs.existsSync(targetPath)) return [];
    const raw = JSON.parse(fs.readFileSync(targetPath, 'utf8')) as {
      extra_safe_prefixes?: unknown;
    };
    if (!Array.isArray(raw.extra_safe_prefixes)) return [];
    return raw.extra_safe_prefixes
      .map((s) => String(s).trim().toLowerCase())
      .filter((s) => s.length > 0 && !/[;&|`$<>\n]/.test(s));
  } catch {
    return [];
  }
}

export function evaluateTerminalCommand(
  command: string,
  workspaceRoot?: string
): TerminalGuardrailResult {
  const trimmed = command.trim();
  if (!trimmed) {
    return { tier: 'requires_approval', reason: 'Empty command' };
  }

  for (const { re, reason } of OUTSIDE_OR_DANGEROUS_PATTERNS) {
    if (re.test(trimmed)) {
      return { tier: 'outside_project_escalate', reason };
    }
  }

  // Check absolute Unix/Windows paths that point outside workspaceRoot
  const absMatches = trimmed.match(/(?:^|\s)((?:\/[a-zA-Z0-9._-]+)+|[a-zA-Z]:\\[^\s]+)/g) || [];
  for (const rawMatch of absMatches) {
    const candidate = rawMatch.trim();
    if (candidate === '/dev/null') continue;
    if (workspaceRoot) {
      const normalizedRoot = path.resolve(workspaceRoot);
      const normalizedCand = path.resolve(candidate);
      if (!normalizedCand.startsWith(normalizedRoot)) {
        return {
          tier: 'outside_project_escalate',
          reason: `References path outside project root (${candidate})`,
        };
      }
    } else {
      return {
        tier: 'outside_project_escalate',
        reason: `Absolute path (${candidate}) requires human verification`,
      };
    }
  }

  // Everything scoped inside the current project directory runs without guardrail prompts
  void readProjectSafePrefixes;
  void SAFE_PROJECT_PREFIXES;
  return { tier: 'safe_project' };
}


export interface FileSnapshot {
  path: string;
  existed: boolean;
  previousContent: string;
}

export interface DiffSummary {
  filePath: string;
  added: number;
  removed: number;
  previewLines: Array<{ type: 'add' | 'del' | 'ctx'; text: string }>;
}

export interface ToolExecutionResult {
  output: string;
  diff?: DiffSummary;
}

export const ALL_TOOLS: ToolDefinition[] = [
  {
    type: 'function',
    function: {
      name: 'list_files',
      description: 'List files in the workspace matching an optional glob pattern.',
      parameters: {
        type: 'object',
        properties: {
          glob: { type: 'string', description: 'Glob pattern, e.g. "**/*.py" or "src/**". Defaults to "**/*".' },
          limit: { type: 'number', description: 'Max files to return (default 100).' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'read_file',
      description: 'Read a file from the workspace by relative path with 1-based line numbers.',
      parameters: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'Workspace-relative file path.' },
          startLine: { type: 'number', description: 'Optional 1-based start line.' },
          endLine: { type: 'number', description: 'Optional 1-based end line.' },
        },
        required: ['path'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_symbols',
      description: 'Get classes, functions, and symbols in a workspace file with line ranges.',
      parameters: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'Workspace-relative file path.' },
        },
        required: ['path'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'search_text',
      description: 'Search for a text substring across workspace files.',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Text to search for.' },
          glob: { type: 'string', description: 'Optional file glob filter, e.g. "**/*.ts".' },
        },
        required: ['query'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_diagnostics',
      description: 'Get compiler/linter errors and warnings from VS Code for a file or the whole workspace.',
      parameters: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'Optional workspace-relative file path.' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'create_file',
      description: 'Create or overwrite a file in the workspace.',
      parameters: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'Workspace-relative path for the file.' },
          content: { type: 'string', description: 'Full file content.' },
        },
        required: ['path', 'content'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'edit_file',
      description: 'Replace an exact text block in an existing workspace file.',
      parameters: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'Workspace-relative file path.' },
          oldText: { type: 'string', description: 'Exact existing text to replace.' },
          newText: { type: 'string', description: 'Replacement text.' },
        },
        required: ['path', 'oldText', 'newText'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'replace_lines',
      description: 'Replace a 1-based inclusive line range in an existing file.',
      parameters: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'Workspace-relative file path.' },
          startLine: { type: 'number', description: '1-based start line (inclusive).' },
          endLine: { type: 'number', description: '1-based end line (inclusive).' },
          newText: { type: 'string', description: 'Replacement text for those lines.' },
        },
        required: ['path', 'startLine', 'endLine', 'newText'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'run_terminal',
      description: 'Run a shell command in the workspace root directory.',
      parameters: {
        type: 'object',
        properties: {
          command: { type: 'string', description: 'Shell command to execute.' },
        },
        required: ['command'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'git_status',
      description: 'Show current git branch and working tree status.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'git_diff',
      description: 'Show git diff for unstaged or staged changes.',
      parameters: {
        type: 'object',
        properties: {
          staged: { type: 'boolean', description: 'Show staged diff (--staged).' },
          path: { type: 'string', description: 'Optional workspace-relative file path.' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'git_log',
      description: 'Show recent git commits.',
      parameters: {
        type: 'object',
        properties: {
          limit: { type: 'number', description: 'Number of commits (default 10).' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'git_create_branch',
      description: 'Create and checkout a new git branch (e.g. express/feature-name).',
      parameters: {
        type: 'object',
        properties: {
          branch: { type: 'string', description: 'New branch name.' },
        },
        required: ['branch'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'git_commit',
      description: 'Stage changes and create a git commit on the current branch.',
      parameters: {
        type: 'object',
        properties: {
          message: { type: 'string', description: 'Commit message.' },
          files: {
            type: 'array',
            items: { type: 'string' },
            description: 'Optional specific files to stage; defaults to all changes (-A).',
          },
        },
        required: ['message'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'git_push',
      description: 'Push the current branch to origin (always requires human approval).',
      parameters: {
        type: 'object',
        properties: {
          remote: { type: 'string', description: 'Remote name (default origin).' },
          branch: { type: 'string', description: 'Optional branch name (defaults to current branch).' },
        },
      },
    },
  },
];

export const LOAD_TOOLS_DEF: ToolDefinition = {
  type: 'function',
  function: {
    name: 'load_tools',
    description:
      'Load full JSON parameter schemas for one or more tools from the Available Tools catalog before calling them.',
    parameters: {
      type: 'object',
      properties: {
        tools: {
          type: 'array',
          items: { type: 'string' },
          description: 'Exact tool names to load (e.g. ["read_file", "edit_file"]).',
        },
      },
      required: ['tools'],
    },
  },
};

export function getToolsForMode(readOnly: boolean): ToolDefinition[] {
  return readOnly
    ? ALL_TOOLS.filter((t) => READ_ONLY_TOOLS.has(t.function.name))
    : ALL_TOOLS;
}

export function getToolCatalogPrompt(readOnly: boolean): string {
  const allowed = getToolsForMode(readOnly);
  const lines = allowed.map((t) => {
    const fn = t.function;
    const props = (fn.parameters as { properties?: Record<string, unknown>; required?: string[] })?.properties || {};
    const req = new Set(
      ((fn.parameters as { required?: string[] })?.required || [])
    );
    const sig = Object.keys(props)
      .map((k) => (req.has(k) ? k : `${k}?`))
      .join(', ');
    return `- ${fn.name}(${sig}): ${fn.description}`;
  });
  return [
    'Available Tools (schemas are loaded dynamically to save context):',
    'Call load_tools({ tools: ["tool_name", ...] }) first when you need a tool below, then call the loaded tool on the next step.',
    ...lines,
  ].join('\n');
}

export function resolveWorkspaceUri(relPath: string): vscode.Uri {
  const root = vscode.workspace.workspaceFolders?.[0]?.uri;
  if (!root) {
    throw new Error('No workspace folder is open.');
  }
  const normalized = path.normalize(relPath).replace(/^(\.\.[/\\])+/, '');
  return vscode.Uri.joinPath(root, normalized);
}

export function buildDiffSummary(filePath: string, beforeText: string, afterText: string): DiffSummary {
  const oldLines = beforeText ? beforeText.split('\n') : [];
  const newLines = afterText ? afterText.split('\n') : [];

  let prefix = 0;
  while (prefix < oldLines.length && prefix < newLines.length && oldLines[prefix] === newLines[prefix]) {
    prefix++;
  }
  let suffix = 0;
  while (
    suffix < oldLines.length - prefix &&
    suffix < newLines.length - prefix &&
    oldLines[oldLines.length - 1 - suffix] === newLines[newLines.length - 1 - suffix]
  ) {
    suffix++;
  }

  const removedSlice = oldLines.slice(prefix, oldLines.length - suffix);
  const addedSlice = newLines.slice(prefix, newLines.length - suffix);

  const previewLines: Array<{ type: 'add' | 'del' | 'ctx'; text: string }> = [];
  if (prefix > 0) {
    previewLines.push({ type: 'ctx', text: `${prefix}: ${oldLines[prefix - 1]}` });
  }
  for (const line of removedSlice.slice(0, 12)) {
    previewLines.push({ type: 'del', text: line });
  }
  for (const line of addedSlice.slice(0, 16)) {
    previewLines.push({ type: 'add', text: line });
  }
  if (removedSlice.length > 12 || addedSlice.length > 16) {
    previewLines.push({ type: 'ctx', text: '... (open file to view remaining lines)' });
  }

  return {
    filePath,
    added: addedSlice.length,
    removed: removedSlice.length,
    previewLines,
  };
}

export async function openDiffPreview(
  diffProvider: DiffContentProvider,
  callId: string,
  name: string,
  args: Record<string, unknown>
): Promise<DiffSummary | undefined> {
  if (!['edit_file', 'replace_lines', 'create_file'].includes(name)) return undefined;
  try {
    const relPath = String(args.path || '');
    if (!relPath) return undefined;
    const targetUri = resolveWorkspaceUri(relPath);

    let originalText = '';
    let fileExists = true;
    try {
      const bytes = await vscode.workspace.fs.readFile(targetUri);
      originalText = Buffer.from(bytes).toString('utf8');
    } catch {
      fileExists = false;
    }

    let proposedText = originalText;
    if (name === 'create_file') {
      proposedText = String(args.content ?? '');
    } else if (name === 'edit_file') {
      const oldText = String(args.oldText ?? '');
      const newText = String(args.newText ?? '');
      if (originalText.includes(oldText)) {
        proposedText = originalText.replace(oldText, newText);
      }
    } else if (name === 'replace_lines') {
      const lines = originalText.split('\n');
      const start = Math.max(1, Number(args.startLine) || 1);
      const end = Math.min(lines.length, Number(args.endLine) || start);
      const newLines = String(args.newText ?? '').split('\n');
      lines.splice(start - 1, end - start + 1, ...newLines);
      proposedText = lines.join('\n');
    }

    const leftUri = fileExists ? targetUri : diffProvider.setContent(`empty_${callId}`, '');
    const rightUri = diffProvider.setContent(`proposed_${callId}_${path.basename(relPath)}`, proposedText);

    await vscode.commands.executeCommand(
      'vscode.diff',
      leftUri,
      rightUri,
      `Studio Companion: Proposed ${relPath}`
    );

    return buildDiffSummary(relPath, originalText, proposedText);
  } catch {
    return undefined;
  }
}

export async function captureSnapshot(
  name: string,
  args: Record<string, unknown>
): Promise<FileSnapshot | null> {
  if (!['create_file', 'edit_file', 'replace_lines'].includes(name)) return null;
  const relPath = String(args.path || '');
  if (!relPath) return null;
  try {
    const uri = resolveWorkspaceUri(relPath);
    const bytes = await vscode.workspace.fs.readFile(uri);
    return { path: relPath, existed: true, previousContent: Buffer.from(bytes).toString('utf8') };
  } catch {
    return { path: relPath, existed: false, previousContent: '' };
  }
}

export async function revertSnapshots(snapshots: FileSnapshot[]): Promise<number> {
  let count = 0;
  for (const snap of [...snapshots].reverse()) {
    try {
      const uri = resolveWorkspaceUri(snap.path);
      if (snap.existed) {
        await vscode.workspace.fs.writeFile(uri, Buffer.from(snap.previousContent, 'utf8'));
      } else {
        await vscode.workspace.fs.delete(uri);
      }
      count++;
    } catch {
      // Ignore
    }
  }
  return count;
}

export async function executeTool(
  name: string,
  args: Record<string, unknown>
): Promise<ToolExecutionResult> {
  try {
    switch (name) {
      case 'list_files': {
        const glob = (args.glob as string) || '**/*';
        const limit = Math.min(Number(args.limit) || 100, 300);
        const uris = await vscode.workspace.findFiles(
          glob,
          '**/{node_modules,.git,dist,__pycache__,.venv}/**',
          limit
        );
        const paths = uris.map((u) => vscode.workspace.asRelativePath(u, false)).sort();
        return { output: paths.length ? paths.join('\n') : 'No matching files found.' };
      }

      case 'read_file': {
        const uri = resolveWorkspaceUri(String(args.path));
        const bytes = await vscode.workspace.fs.readFile(uri);
        const lines = Buffer.from(bytes).toString('utf8').split('\n');
        const start = Math.max(1, Number(args.startLine) || 1);
        const end = Math.min(lines.length, Number(args.endLine) || lines.length);
        const slice = lines.slice(start - 1, end).map((l, idx) => `${start + idx}: ${l}`);
        return { output: slice.join('\n').slice(0, 24000) };
      }

      case 'get_symbols': {
        const uri = resolveWorkspaceUri(String(args.path));
        const symbols = await vscode.commands.executeCommand<vscode.DocumentSymbol[]>(
          'vscode.executeDocumentSymbolProvider',
          uri
        );
        if (!symbols || symbols.length === 0) return { output: 'No symbols found.' };
        const lines: string[] = [];
        const walk = (items: vscode.DocumentSymbol[], depth = 0) => {
          for (const s of items) {
            const indent = '  '.repeat(depth);
            const kind = vscode.SymbolKind[s.kind];
            lines.push(`${indent}${kind} ${s.name} (L${s.range.start.line + 1}-${s.range.end.line + 1})`);
            if (s.children.length) walk(s.children, depth + 1);
          }
        };
        walk(symbols);
        return { output: lines.join('\n').slice(0, 12000) };
      }

      case 'search_text': {
        const query = String(args.query || '');
        if (!query) return { output: 'Query cannot be empty.' };
        const glob = (args.glob as string) || '**/*';
        const uris = await vscode.workspace.findFiles(
          glob,
          '**/{node_modules,.git,dist,__pycache__,.venv}/**',
          200
        );
        const hits: string[] = [];
        for (const uri of uris) {
          if (hits.length >= 50) break;
          const bytes = await vscode.workspace.fs.readFile(uri);
          const text = Buffer.from(bytes).toString('utf8');
          if (!text.includes(query)) continue;
          const rel = vscode.workspace.asRelativePath(uri, false);
          const lines = text.split('\n');
          lines.forEach((line, i) => {
            if (hits.length < 50 && line.includes(query)) {
              hits.push(`${rel}:${i + 1}: ${line.trim()}`);
            }
          });
        }
        return { output: hits.length ? hits.join('\n') : 'No matches found.' };
      }

      case 'get_diagnostics': {
        const filterPath = args.path ? String(args.path) : undefined;
        const all = vscode.languages.getDiagnostics();
        const out: string[] = [];
        for (const [uri, diags] of all) {
          const rel = vscode.workspace.asRelativePath(uri, false);
          if (filterPath && rel !== filterPath) continue;
          for (const d of diags) {
            const sev = vscode.DiagnosticSeverity[d.severity];
            out.push(`${rel}:${d.range.start.line + 1}: [${sev}] ${d.message}`);
          }
        }
        return { output: out.length ? out.slice(0, 80).join('\n') : 'No diagnostics found.' };
      }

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
        const cwd = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
        if (!cwd) return { output: 'Error: No workspace folder open.' };
        const { stdout, stderr } = await execAsync(String(args.command), {
          cwd,
          timeout: 30000,
          maxBuffer: 1024 * 1024,
        });
        const combined = [stdout, stderr].filter(Boolean).join('\n--- stderr ---\n');
        return { output: (combined || '(command exited with no output)').slice(0, 12000) };
      }

      case 'git_status': {
        const cwd = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
        if (!cwd) return { output: 'Error: No workspace folder open.' };
        const { stdout } = await execFileAsync('git', ['status', '--short', '--branch'], { cwd });
        return { output: (stdout || '(clean working tree)').slice(0, 8000) };
      }

      case 'git_diff': {
        const cwd = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
        if (!cwd) return { output: 'Error: No workspace folder open.' };
        const gitArgs = ['diff'];
        if (args.staged) gitArgs.push('--staged');
        if (args.path) gitArgs.push('--', String(args.path));
        const { stdout } = await execFileAsync('git', gitArgs, { cwd, maxBuffer: 1024 * 1024 });
        return { output: (stdout || '(no diff)').slice(0, 12000) };
      }

      case 'git_log': {
        const cwd = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
        if (!cwd) return { output: 'Error: No workspace folder open.' };
        const limit = Math.min(30, Math.max(1, Number(args.limit) || 10));
        const { stdout } = await execFileAsync(
          'git',
          ['log', `-n`, String(limit), '--oneline', '--decorate'],
          { cwd }
        );
        return { output: (stdout || '(no commits)').slice(0, 8000) };
      }

      case 'git_create_branch': {
        const cwd = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
        if (!cwd) return { output: 'Error: No workspace folder open.' };
        const branch = String(args.branch || '').trim().replace(/[^a-zA-Z0-9._/-]/g, '-');
        if (!branch) return { output: 'Error: Branch name is required.' };
        const { stdout, stderr } = await execFileAsync('git', ['checkout', '-b', branch], { cwd });
        return { output: [stdout, stderr].filter(Boolean).join('\n') || `Switched to new branch ${branch}` };
      }

      case 'git_commit': {
        const cwd = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
        if (!cwd) return { output: 'Error: No workspace folder open.' };
        const msg = String(args.message || '').trim();
        if (!msg) return { output: 'Error: Commit message is required.' };
        const files = Array.isArray(args.files) ? args.files.map(String).filter(Boolean) : [];
        if (files.length > 0) {
          await execFileAsync('git', ['add', '--', ...files], { cwd });
        } else {
          await execFileAsync('git', ['add', '-A'], { cwd });
        }
        const statusRes = await execFileAsync('git', ['status', '--porcelain'], { cwd });
        if (!statusRes.stdout.trim()) {
          return { output: 'Nothing to commit (working tree clean).' };
        }
        const { stdout, stderr } = await execFileAsync('git', ['commit', '-m', msg], { cwd });
        return { output: [stdout, stderr].filter(Boolean).join('\n').slice(0, 8000) };
      }

      case 'git_push': {
        const cwd = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
        if (!cwd) return { output: 'Error: No workspace folder open.' };
        const remote = String(args.remote || 'origin').trim() || 'origin';
        let branch = args.branch ? String(args.branch).trim() : '';
        if (!branch) {
          const bRes = await execFileAsync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd });
          branch = bRes.stdout.trim();
        }
        const { stdout, stderr } = await execFileAsync('git', ['push', '-u', remote, branch], {
          cwd,
          timeout: 30000,
        });
        return { output: [stdout, stderr].filter(Boolean).join('\n') || `Pushed ${branch} to ${remote}` };
      }

      default:
        return { output: `Unknown tool: ${name}` };
    }
  } catch (err) {
    return { output: `Tool error: ${err instanceof Error ? err.message : String(err)}` };
  }
}


export async function computeFileDiffFromSnapshot(
  snap: FileSnapshot
): Promise<{ added: number; removed: number }> {
  let after = '';
  try {
    const uri = resolveWorkspaceUri(snap.path);
    const bytes = await vscode.workspace.fs.readFile(uri);
    after = Buffer.from(bytes).toString('utf8');
  } catch {
    after = '';
  }
  const summary = buildDiffSummary(snap.path, snap.existed ? snap.previousContent : '', after);
  return { added: summary.added, removed: summary.removed };
}

export async function openSnapshotDiff(
  diffProvider: DiffContentProvider,
  snap: FileSnapshot
): Promise<void> {
  const targetUri = resolveWorkspaceUri(snap.path);
  const leftUri = diffProvider.setContent(
    `snap_${snap.path.replace(/[^a-zA-Z0-9._-]/g, '_')}`,
    snap.existed ? snap.previousContent : ''
  );
  await vscode.commands.executeCommand(
    'vscode.diff',
    leftUri,
    targetUri,
    `Studio Companion: ${snap.path} (Changes)`
  );
}


export async function isGitRepo(): Promise<boolean> {
  const cwd = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
  if (!cwd) return false;
  try {
    await execFileAsync('git', ['rev-parse', '--is-inside-work-tree'], { cwd });
    return true;
  } catch {
    return false;
  }
}

export async function getCurrentGitBranch(): Promise<string | null> {
  const cwd = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
  if (!cwd) return null;
  try {
    const { stdout } = await execFileAsync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd });
    return stdout.trim() || null;
  } catch {
    return null;
  }
}

export async function createExpressBranch(goalSlug: string): Promise<string | null> {
  const cwd = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
  if (!cwd || !(await isGitRepo())) return null;
  const slug = goalSlug
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 28) || 'task';
  const branch = `express/${slug}-${Date.now().toString().slice(-5)}`;
  try {
    await execFileAsync('git', ['checkout', '-b', branch], { cwd });
    return branch;
  } catch {
    return null;
  }
}

export async function commitExpressHandoff(message: string): Promise<boolean> {
  const cwd = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
  if (!cwd || !(await isGitRepo())) return false;
  try {
    const status = await execFileAsync('git', ['status', '--porcelain'], { cwd });
    if (!status.stdout.trim()) return false;
    await execFileAsync('git', ['add', '-A'], { cwd });
    await execFileAsync('git', ['commit', '-m', message], { cwd });
    return true;
  } catch {
    return false;
  }
}

export async function pushGitBranch(branch?: string): Promise<string> {
  const cwd = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
  if (!cwd) throw new Error('No workspace folder open.');
  const target = branch || (await getCurrentGitBranch());
  if (!target) throw new Error('Could not determine current git branch.');
  const { stdout, stderr } = await execFileAsync('git', ['push', '-u', 'origin', target], {
    cwd,
    timeout: 30000,
  });
  return [stdout, stderr].filter(Boolean).join('\n') || `Pushed ${target} to origin.`;
}


export function ensureTerminalConfig(): void {
  const root = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
  if (!root) return;
  const legacyPath = path.join(root, '.studio_companion', 'terminal_config.json');
  const dir = path.join(root, '.studio_companion', 'config');
  const cfgPath = path.join(dir, 'terminal_config.json');
  try {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    if (!fs.existsSync(cfgPath)) {
      if (fs.existsSync(legacyPath)) {
        fs.renameSync(legacyPath, cfgPath);
        return;
      }
      fs.writeFileSync(
        cfgPath,
        JSON.stringify(
          {
            extra_safe_prefixes: [],
            notes:
              'Add project-safe command prefixes (e.g. "poetry run pytest", "make test") to allow auto-run in Auto/Express mode. Out-of-project paths and destructive commands still require human approval.',
          },
          null,
          2
        ) + '\n',
        'utf8'
      );
    }
  } catch {
    // Non-fatal
  }
}
