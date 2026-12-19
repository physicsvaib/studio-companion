import * as path from 'path';
import { getRuntimeHost } from '../core/host/runtimeHost';

export { openDiffPreview } from './diffPreview';
export * from './fileSnapshots';

export interface DiffSummary {
  filePath: string;
  added: number;
  removed: number;
  previewLines: Array<{ type: 'add' | 'del' | 'ctx'; text: string }>;
}

export function resolveWorkspacePath(relPath: string): string {
  const root = getRuntimeHost().getWorkspaceRoot();
  if (!root) {
    throw new Error('No workspace folder is open.');
  }
  const normalized = path.normalize(relPath).replace(/^(\.\.[/\\])+/, '');
  const resolved = path.resolve(root, normalized);
  if (resolved !== root && !resolved.startsWith(root + path.sep)) {
    throw new Error(`Invalid workspace path: ${relPath}`);
  }
  return resolved;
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
