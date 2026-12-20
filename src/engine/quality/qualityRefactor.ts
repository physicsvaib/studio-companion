import * as fs from 'node:fs';
import { LMStudioClient } from '../../infra/llm/client';
import { FileSnapshot } from '../../tools/fileSnapshots';
import { FileQualityReport } from './qualityCheck';
import { QualityTargetFile } from './qualityTarget';

export interface RefactorFileResult {
  filePath: string;
  changed: boolean;
  snapshot: FileSnapshot | null;
}

function extractCodeBlock(raw: string): string | null {
  const m = raw.match(/```[a-zA-Z0-9_-]*\r?\n([\s\S]*?)```/);
  if (m?.[1]) return m[1];
  const trimmed = raw.trim();
  return trimmed.length > 0 ? `${trimmed}\n` : null;
}

export async function refactorFileFromReport(opts: {
  client: LMStudioClient;
  modelId: string;
  target: QualityTargetFile;
  report: FileQualityReport;
  maxFileLines: number;
}): Promise<RefactorFileResult> {
  if (!opts.report.findings.length) {
    return { filePath: opts.target.relPath, changed: false, snapshot: null };
  }
  const previousContent = await fs.promises.readFile(opts.target.absPath, 'utf8');
  const findingsBlock = opts.report.findings
    .map((f, i) => `${i + 1}. [${f.check}] (${f.location || 'general'}) ${f.issue} -> Fix: ${f.suggestion}`)
    .join('\n');
  const prompt = [
    `Refactor ONLY this single file to resolve the reported issues: ${opts.target.relPath}`,
    'Preserve existing external exports, function signatures, and behavior.',
    `Keep the file under ${opts.maxFileLines} lines and write ZERO comments or docstrings.`,
    `Reported issues:\n${findingsBlock}`,
    'Return ONLY the complete refactored file inside a single fenced code block.',
    `Current file:\n\`\`\`\n${previousContent}\n\`\`\``,
  ].join('\n\n');
  const raw = await opts.client.completeOnce(opts.modelId, [{ role: 'user', content: prompt }], undefined, 0.2);
  const nextContent = extractCodeBlock(raw);
  if (!nextContent || nextContent.trim() === previousContent.trim()) {
    return { filePath: opts.target.relPath, changed: false, snapshot: null };
  }
  const snapshot: FileSnapshot = { path: opts.target.relPath, existed: true, previousContent };
  await fs.promises.writeFile(opts.target.absPath, nextContent, 'utf8');
  return { filePath: opts.target.relPath, changed: true, snapshot };
}
