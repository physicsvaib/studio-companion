import * as fs from 'node:fs';
import * as path from 'node:path';
import { LMStudioClient } from '../../infra/llm/client';
import { mirroredReportPaths, QualityCheckMode, QualityTargetFile } from './qualityTarget';

export interface QualityFinding {
  check: string;
  issue: string;
  location: string;
  suggestion: string;
}

export interface FileQualityReport {
  filePath: string;
  mode: QualityCheckMode;
  findings: QualityFinding[];
  checkedAt: number;
}

function parseFindings(raw: string, fallbackCheck: string): QualityFinding[] {
  const s = raw.indexOf('{');
  const e = raw.lastIndexOf('}');
  if (s < 0 || e <= s) return [];
  try {
    const parsed = JSON.parse(raw.slice(s, e + 1)) as { findings?: unknown[] };
    if (!Array.isArray(parsed.findings)) return [];
    return parsed.findings
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((item) => ({
        check: String(item.check || fallbackCheck).trim(),
        issue: String(item.issue || '').trim(),
        location: String(item.location || '').trim(),
        suggestion: String(item.suggestion || '').trim(),
      }))
      .filter((f) => f.issue.length > 0);
  } catch (err) {
    void err;
    return [];
  }
}

export async function runQualityCheckForFile(opts: {
  client: LMStudioClient;
  modelId: string;
  target: QualityTargetFile;
  checks: string[];
  mode: QualityCheckMode;
}): Promise<FileQualityReport> {
  const content = await fs.promises.readFile(opts.target.absPath, 'utf8');
  const numbered = content.split(/\r?\n/).map((line, i) => `${i + 1}: ${line}`).join('\n');
  const findings: QualityFinding[] = [];
  const groups = opts.mode === 'individual' ? opts.checks.map((c) => [c]) : [opts.checks];
  for (const group of groups) {
    const checksBlock = group.map((c, i) => `${i + 1}. ${c}`).join('\n');
    const prompt = [
      `Review ONLY this single file: ${opts.target.relPath}`,
      'Do NOT reference any other files or functions not present in the code below.',
      `Checks to evaluate:\n${checksBlock}`,
      'Return ONLY valid JSON: {"findings":[{"check":"short check name","issue":"concrete problem","location":"line or symbol","suggestion":"specific fix"}]}. If there are no real issues, return {"findings":[]}.',
      `File content:\n\`\`\`\n${numbered}\n\`\`\``,
    ].join('\n\n');
    const raw = await opts.client.completeOnce(opts.modelId, [{ role: 'user', content: prompt }], undefined, 0.2);
    findings.push(...parseFindings(raw, group[0] || 'quality'));
  }
  return { filePath: opts.target.relPath, mode: opts.mode, findings, checkedAt: Date.now() };
}

export async function writeMirroredQualityReport(workspaceRoot: string, report: FileQualityReport): Promise<{ jsonPath: string; mdPath: string }> {
  const paths = mirroredReportPaths(workspaceRoot, report.filePath);
  await fs.promises.mkdir(path.dirname(paths.jsonPath), { recursive: true });
  await fs.promises.writeFile(paths.jsonPath, JSON.stringify(report, null, 2), 'utf8');
  const body = report.findings.length
    ? report.findings.map((f, i) => `${i + 1}. **[${f.check}]** (${f.location || 'general'})\n   - **Issue:** ${f.issue}\n   - **Fix:** ${f.suggestion}`).join('\n\n')
    : 'No issues found.';
  const md = `# Quality Report — \`${report.filePath}\`\n\nMode: \`${report.mode}\`\n\n${body}\n`;
  await fs.promises.writeFile(paths.mdPath, md, 'utf8');
  return paths;
}

export function formatQualitySummaryMarkdown(label: string, reports: FileQualityReport[]): string {
  const totalIssues = reports.reduce((sum, r) => sum + r.findings.length, 0);
  const lines = reports.map((r) => {
    if (!r.findings.length) return `- **\`${r.filePath}\`** — clean (0 issues)`;
    const top = r.findings.slice(0, 2).map((f) => `${f.check}: ${f.issue}`).join('; ');
    return `- **\`${r.filePath}\`** — ${r.findings.length} issue(s) (${top})`;
  });
  return [
    `### Quality Check — \`${label}\` (${reports.length} file(s), ${totalIssues} issue(s))`,
    ...lines,
    'Reports saved under `.studio_companion/scratch_pad/quality_reports/` mirroring the source tree.',
  ].join('\n');
}
