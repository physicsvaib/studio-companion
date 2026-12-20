import { getEffectiveMaxFileLines } from '../../core/permissions/fileLimitGuard';
import { FileQualityReport, formatQualitySummaryMarkdown, runQualityCheckForFile, writeMirroredQualityReport } from '../../engine/quality/qualityCheck';
import { refactorFileFromReport } from '../../engine/quality/qualityRefactor';
import { DEFAULT_QUALITY_CHECKS, QualityCheckMode, QualityTargetFile, resolveQualityTargets } from '../../engine/quality/qualityTarget';
import { getActiveWorkspaceRootPath } from '../../infra/storage/workspaceRoot';
import { FileSnapshot } from '../../tools/fileSnapshots';
import { runStreamingTerminal } from '../../tools/terminalExec';
import { detectRunnerInDir } from '../../tools/testTools';
import { SlashCommandHost } from './slashCommandTypes';

function readQualityConfig(host: SlashCommandHost): { checks: string[]; mode: QualityCheckMode } {
  const cfg = host.getQualityConfig?.();
  const checks = Array.isArray(cfg?.checks) && cfg.checks.length > 0 ? cfg.checks : DEFAULT_QUALITY_CHECKS;
  const mode: QualityCheckMode = cfg?.mode === 'individual' ? 'individual' : 'combined';
  return { checks, mode };
}

async function runChecksOnTargets(
  host: SlashCommandHost,
  root: string,
  files: QualityTargetFile[]
): Promise<FileQualityReport[] | null> {
  const client = host.getLlmClient?.();
  if (!client || !host.selectedModelId) {
    host.post({ type: 'error', message: 'Load and select a model before running quality checks.' });
    return null;
  }
  const { checks, mode } = readQualityConfig(host);
  const reports: FileQualityReport[] = [];
  for (let i = 0; i < files.length; i++) {
    const target = files[i];
    host.post({ type: 'agentStatus', status: `Quality check (${i + 1}/${files.length}): ${target.relPath}`, phase: 'QUALITY' });
    const report = await runQualityCheckForFile({ client, modelId: host.selectedModelId, target, checks, mode });
    await writeMirroredQualityReport(root, report);
    reports.push(report);
  }
  return reports;
}

export async function handleQualityCheckSlash(host: SlashCommandHost, arg: string): Promise<void> {
  const root = getActiveWorkspaceRootPath();
  if (!root) { host.post({ type: 'error', message: 'Open a workspace folder first.' }); return; }
  const resolved = resolveQualityTargets(arg, root, host.getActiveFilePath?.());
  if (!resolved.ok) { host.post({ type: 'error', message: resolved.error }); return; }
  try {
    const reports = await runChecksOnTargets(host, root, resolved.files);
    if (!reports) return;
    host.post({ type: 'info', message: formatQualitySummaryMarkdown(resolved.label, reports) });
  } catch (err) {
    host.post({ type: 'error', message: `Quality check failed: ${err instanceof Error ? err.message : String(err)}` });
  } finally {
    host.post({ type: 'agentStatus', status: '', phase: '' });
  }
}

export async function handleRefactorSlash(host: SlashCommandHost, arg: string): Promise<void> {
  const root = getActiveWorkspaceRootPath();
  if (!root) { host.post({ type: 'error', message: 'Open a workspace folder first.' }); return; }
  const resolved = resolveQualityTargets(arg, root, host.getActiveFilePath?.());
  if (!resolved.ok) { host.post({ type: 'error', message: resolved.error }); return; }
  const client = host.getLlmClient?.();
  if (!client || !host.selectedModelId) { host.post({ type: 'error', message: 'Load and select a model first.' }); return; }
  try {
    const reports = await runChecksOnTargets(host, root, resolved.files);
    if (!reports) return;
    const snapshots: FileSnapshot[] = [];
    const changedFiles: string[] = [];
    const maxFileLines = getEffectiveMaxFileLines();
    for (let i = 0; i < resolved.files.length; i++) {
      const target = resolved.files[i];
      host.post({ type: 'agentStatus', status: `Refactoring (${i + 1}/${resolved.files.length}): ${target.relPath}`, phase: 'REFACTOR' });
      const res = await refactorFileFromReport({ client, modelId: host.selectedModelId, target, report: reports[i], maxFileLines });
      if (res.changed && res.snapshot) { snapshots.push(res.snapshot); changedFiles.push(res.filePath); }
    }
    if (snapshots.length > 0) await host.recordSnapshots?.(`refactor_${Date.now()}`, snapshots);
    host.post({
      type: 'info',
      message: changedFiles.length
        ? `### Refactor — \`${resolved.label}\`\nRefactored ${changedFiles.length} file(s): ${changedFiles.map((f) => `\`${f}\``).join(', ')}. Review green/red diffs in Changed Files.`
        : `### Refactor — \`${resolved.label}\`\nNo changes needed across ${resolved.files.length} file(s).`,
    });
    if (!changedFiles.length) return;
    const runner = detectRunnerInDir(root);
    if (!runner.testCommand) return;
    host.post({ type: 'agentStatus', status: `Running tests: ${runner.testCommand}`, phase: 'VERIFY' });
    const testOut = await runStreamingTerminal(`refactor_test_${Date.now()}`, runner.testCommand, root);
    const failed = /\b(?:fail(?:ed|ing)?|error|exit\s+(?:code\s+)?[1-9])/i.test(testOut) && !/\bexit\s+(?:code\s+)?0\b/i.test(testOut);
    if (failed) {
      host.post({
        type: 'warn',
        message: `Tests failed after refactor. Check these changed file(s): ${changedFiles.map((f) => `\`${f}\``).join(', ')}.`,
      });
    }
  } catch (err) {
    host.post({ type: 'error', message: `Refactor failed: ${err instanceof Error ? err.message : String(err)}` });
  } finally {
    host.post({ type: 'agentStatus', status: '', phase: '' });
  }
}
