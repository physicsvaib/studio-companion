import * as fs from 'fs';
import * as path from 'path';
import { getRuntimeHost } from '../core/host/runtimeHost';
import { isSensitiveFilePath } from '../core/permissions/secretGuard';

function resolveWorkspaceFilePath(relPath: string): string | null {
  const root = getRuntimeHost().getWorkspaceRoot();
  if (!root || !relPath) return null;
  const resolved = path.resolve(root, relPath);
  if (resolved !== root && !resolved.startsWith(root + path.sep)) return null;
  return resolved;
}

export async function runLspTool(
  name: 'read_range' | 'find_references' | 'get_definition',
  args: Record<string, unknown>
): Promise<string> {
  const relPath = String(args.path || '').trim();
  if (isSensitiveFilePath(relPath)) return `Blocked: "${relPath}" is a protected secret/sensitive file.`;
  const fullPath = resolveWorkspaceFilePath(relPath);
  if (!fullPath) return `Tool error: Invalid workspace path "${relPath}".`;

  if (name === 'read_range') {
    const text = await fs.promises.readFile(fullPath, 'utf8');
    const lines = text.split('\n');
    const start = Math.max(1, Math.floor(Number(args.startLine || 1)));
    const end = Math.min(lines.length, Math.max(start, Math.floor(Number(args.endLine || start + 80))));
    const cappedEnd = Math.min(end, start + 199);
    const out: string[] = [];
    for (let i = start; i <= cappedEnd; i++) {
      out.push(`${i}: ${lines[i - 1]}`);
    }
    return `File: ${relPath} (lines ${start}-${cappedEnd} of ${lines.length})\n${out.join('\n')}`;
  }

  const line = Number(args.line || 1);
  const symbol = typeof args.symbol === 'string' ? args.symbol.trim() : undefined;
  const editor = getRuntimeHost().editor;

  if (name === 'find_references') {
    if (!editor?.findReferences) return 'LSP find_references is unavailable in headless mode; use search_text instead.';
    return editor.findReferences(relPath, line, symbol);
  }

  if (!editor?.getDefinition) return 'LSP get_definition is unavailable in headless mode; use search_text instead.';
  return editor.getDefinition(relPath, line, symbol);
}
