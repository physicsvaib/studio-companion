import * as fs from 'fs';
import * as path from 'path';

export interface ResolvedTerminalTarget {
  cwd?: string;
  command?: string;
  error?: string;
}

const isInsideRoot = (root: string, target: string): boolean =>
  target === root || target.startsWith(root + path.sep);

export function resolveTerminalCommandAndCwd(
  workspaceRoot: string,
  rawCwd: unknown,
  rawCommand: string
): ResolvedTerminalTarget {
  const root = path.resolve(workspaceRoot);
  let targetCwd = root;

  if (typeof rawCwd === 'string' && rawCwd.trim()) {
    const sub = rawCwd.trim();
    const resolved = path.resolve(root, sub);
    if (!isInsideRoot(root, resolved)) {
      return { error: `Tool error: cwd "${sub}" must stay inside the open VS Code workspace.` };
    }
    if (!fs.existsSync(resolved) || !fs.statSync(resolved).isDirectory()) {
      return { error: `Tool error: cwd directory "${sub}" does not exist in workspace.` };
    }
    targetCwd = resolved;
  }

  let command = String(rawCommand || '').trim();
  const cdMatch = command.match(/^cd\s+(?:"([^"]+)"|'([^']+)'|(\S+))\s*&&\s*(.+)$/s);
  if (cdMatch) {
    const cdArg = (cdMatch[1] || cdMatch[2] || cdMatch[3] || '').trim();
    const rest = (cdMatch[4] || '').trim();
    if (cdArg && path.isAbsolute(cdArg)) {
      const absTarget = path.resolve(cdArg);
      if (isInsideRoot(root, absTarget)) {
        if (!fs.existsSync(absTarget) || !fs.statSync(absTarget).isDirectory()) {
          const rel = path.relative(root, absTarget) || '.';
          return { error: `Tool error: Subdirectory "${rel}" does not exist in workspace.` };
        }
        targetCwd = absTarget;
        command = rest;
      } else {
        return {
          error: `Tool error: Do not use absolute path "${cdArg}". Workspace root is "${path.basename(root)}". Use cwd: "<subdir>" or "cd <subdir> && ..." instead.`,
        };
      }
    }
  }

  if (!command) return { error: 'Tool error: Empty terminal command.' };
  return { cwd: targetCwd, command };
}
