import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { readGuidanceTextSync, readRulesetTextSync } from '../config/ruleset';

export function extractMaxFileLinesLimit(): number | null {
  const guidance = readGuidanceTextSync();
  const ruleset = readRulesetTextSync();
  const combined = `${guidance}\n${ruleset}`;
  const metaMatch = combined.match(/max_file_lines\s*:\s*(\d+)/i);
  if (metaMatch) {
    const n = Number(metaMatch[1]);
    if (Number.isFinite(n) && n >= 20) return n;
  }
  const nlpMatch = combined.match(
    /(?:no\s+files?\s+(?:should\s+be\s+)?(?:beyond|over|exceed(?:ing)?)|max(?:imum)?\s+file\s+(?:length|lines?)\s*(?:of|:)?)\s*(\d+)\s*lines?/i
  );
  if (nlpMatch) {
    const n = Number(nlpMatch[1]);
    if (Number.isFinite(n) && n >= 20) return n;
  }
  return null;
}

export function estimateResultingFileLines(toolName: string, args: Record<string, unknown>): number | null {
  const relPath = String(args.path || '');
  if (!relPath) return null;
  if (toolName === 'create_file') {
    return String(args.content ?? '').split('\n').length;
  }
  const root = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
  if (!root) return null;
  const fullPath = path.join(root, path.normalize(relPath).replace(/^(\.\.[/\\])+/, ''));
  let original = '';
  try {
    if (fs.existsSync(fullPath)) {
      original = fs.readFileSync(fullPath, 'utf8');
    }
  } catch {
    return null;
  }
  if (toolName === 'edit_file') {
    const oldText = String(args.oldText ?? '');
    const newText = String(args.newText ?? '');
    if (!oldText || !original.includes(oldText)) return null;
    return original.replace(oldText, newText).split('\n').length;
  }
  if (toolName === 'replace_lines') {
    const lines = original.split('\n');
    const start = Math.max(1, Number(args.startLine) || 1);
    const end = Math.min(lines.length, Number(args.endLine) || start);
    const newLines = String(args.newText ?? '').split('\n');
    lines.splice(start - 1, end - start + 1, ...newLines);
    return lines.length;
  }
  return null;
}

export function detectShellFileWrite(command: string): boolean {
  const cleaned = command
    .replace(/2>&1|1>&2|>&2/g, '')
    .replace(/>>?\s*\/dev\/null/gi, '');
  if (/(?:^|\s)(?:>>?|tee\s+)/.test(cleaned)) return true;
  if (/\bcat\s+<</.test(cleaned)) return true;
  return false;
}
