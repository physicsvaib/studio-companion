import * as fs from 'fs';
import * as path from 'path';
import { checkFakeTestFile, commentPolicyNote } from '../core/permissions/codeQualityGuard';
import { isSensitiveFilePath } from '../core/permissions/secretGuard';
import { DiffSummary, buildDiffSummary, resolveWorkspacePath } from './snapshotDiff';

export function validateFileTarget(relPath: string): string | null {
  if (!relPath) return 'Tool error: Missing required "path" argument.';
  if (isSensitiveFilePath(relPath)) return `Blocked: "${relPath}" is a protected secret/sensitive file.`;
  return null;
}

export async function readBeforeOrEmpty(fullPath: string): Promise<string> {
  try {
    return await fs.promises.readFile(fullPath, 'utf8');
  } catch (err) {
    void err;
    return '';
  }
}

export function replaceExactText(before: string, rawOld: string, newText: string, relPath: string): { after?: string; error?: string } {
  const matchOld = before.includes(rawOld)
    ? rawOld
    : before.includes('\r\n') && before.includes(rawOld.replace(/\n/g, '\r\n'))
      ? rawOld.replace(/\n/g, '\r\n')
      : '';
  const idx = matchOld ? before.indexOf(matchOld) : -1;
  if (idx === -1) {
    return {
      error: `Error: oldText not found in ${relPath} (${before.split('\n').length} lines). Use read_file to inspect exact lines or replace_lines instead.`,
    };
  }
  return { after: before.slice(0, idx) + newText + before.slice(idx + matchOld.length) };
}

export function spliceLineRange(
  before: string,
  rawStart: unknown,
  rawEnd: unknown,
  newText: string,
): { after: string; startLine: number; endLine: number } {
  const lines = before.split('\n');
  const startLine = Math.min(lines.length, Math.max(1, Number(rawStart) || 1));
  const endLine = Math.max(startLine, Math.min(lines.length, Number(rawEnd) || startLine));
  lines.splice(startLine - 1, endLine - startLine + 1, ...newText.split('\n'));
  return { after: lines.join('\n'), startLine, endLine };
}

export async function commitFileWrite(
  relPath: string,
  before: string,
  after: string,
  verb: string,
  checkFake = false,
): Promise<{ output: string; diff?: DiffSummary }> {
  if (checkFake) {
    const fakeErr = checkFakeTestFile(relPath, after);
    if (fakeErr) return { output: fakeErr };
  }
  const fullPath = resolveWorkspacePath(relPath);
  await fs.promises.mkdir(path.dirname(fullPath), { recursive: true });
  await fs.promises.writeFile(fullPath, after, 'utf8');
  return {
    output: `${verb} ${relPath}${commentPolicyNote(relPath, after)}`,
    diff: buildDiffSummary(relPath, before, after),
  };
}
