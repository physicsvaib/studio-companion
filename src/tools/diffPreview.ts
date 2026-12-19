import * as fs from 'fs';
import * as path from 'path';
import { getRuntimeHost } from '../core/host/runtimeHost';
import { DiffSummary, buildDiffSummary, resolveWorkspacePath } from './snapshotDiff';

export async function openDiffPreview(
  _diffProvider: unknown,
  callId: string,
  name: string,
  args: Record<string, unknown>,
): Promise<DiffSummary | undefined> {
  if (!['edit_file', 'replace_lines', 'create_file'].includes(name)) return undefined;
  try {
    const relPath = String(args.path || '');
    if (!relPath) return undefined;
    const targetPath = resolveWorkspacePath(relPath);

    let originalText = '';
    let fileExists = true;
    try {
      originalText = await fs.promises.readFile(targetPath, 'utf8');
    } catch (err) {
      void err;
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

    await getRuntimeHost().editor?.openDiffProposed?.(
      fileExists ? relPath : null,
      `proposed_${callId}_${path.basename(relPath)}`,
      proposedText,
      `Studio Companion: Proposed ${relPath}`,
    );

    return buildDiffSummary(relPath, originalText, proposedText);
  } catch (err) {
    void err;
    return undefined;
  }
}
