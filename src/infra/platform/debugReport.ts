import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as vscode from 'vscode';
import { readContextConfig } from '../../core/config/contextConfig';
import { buildJaegerUiTracesJson, buildRecentOtlpTracesJson } from '../../core/logging/tracer';
import { formatDebugReportMarkdown } from './debugReportMarkdown';

export interface DebugReportInput {
  extensionVersion: string;
  selectedModelId: string;
  loadedModelsCount: number;
  mode: string;
  methodology: string;
}

export async function buildRedactedDebugReport(opts: DebugReportInput): Promise<string> {
  const cfg = vscode.workspace.getConfiguration('studioCompanion');
  const ctxCfg = await readContextConfig();
  const baseUrl = cfg.get<string>('baseUrl') || 'http://localhost:1234';
  const hasToken = Boolean((cfg.get<string>('apiToken') || '').trim());
  const jaeger = buildJaegerUiTracesJson();

  const report = {
    generatedAt: new Date().toISOString(),
    extensionVersion: opts.extensionVersion,
    vscodeVersion: vscode.version,
    platform: `${os.platform()} ${os.release()} (${os.arch()})`,
    memoryMB: {
      total: Math.round(os.totalmem() / (1024 * 1024)),
      free: Math.round(os.freemem() / (1024 * 1024)),
    },
    lmStudio: {
      provider: cfg.get<string>('provider') || 'auto',
      baseUrl,
      apiTokenConfigured: hasToken ? '[REDACTED]' : false,
      selectedModelId: opts.selectedModelId || 'none',
      loadedModelsCount: opts.loadedModelsCount,
    },
    activeState: { mode: opts.mode, methodology: opts.methodology },
    tracing: {
      enabled: cfg.get<boolean>('enableTracing', true),
      endpoint: cfg.get<string>('traceEndpoint') || cfg.get<string>('jaegerEndpoint') || 'http://localhost:6006/v1/traces',
      bufferedTraces: jaeger.data.length,
      bufferedSpans: jaeger.spanCount,
    },
    contextConfig: ctxCfg,
  };
  return JSON.stringify(report, null, 2);
}

export async function createJaegerDebugReportFiles(opts: DebugReportInput): Promise<{ reportPath: string; jaegerPath: string; otlpPath: string; spanCount: number }> {
  const root = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
  const outDir = root
    ? path.join(root, '.studio_companion', 'scratch_pad', 'debug_reports')
    : path.join(os.tmpdir(), 'studio-companion-debug');
  fs.mkdirSync(outDir, { recursive: true });

  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const jaeger = buildJaegerUiTracesJson();
  const jaegerPath = path.join(outDir, `jaeger-trace-${stamp}.json`);
  const otlpPath = path.join(outDir, `otlp-trace-${stamp}.json`);
  const reportPath = path.join(outDir, `debug-report-${stamp}.md`);

  fs.writeFileSync(jaegerPath, JSON.stringify({ data: jaeger.data }, null, 2), 'utf8');
  fs.writeFileSync(otlpPath, JSON.stringify(buildRecentOtlpTracesJson(), null, 2), 'utf8');
  const snapshotJson = await buildRedactedDebugReport(opts);

  const md = formatDebugReportMarkdown({
    traceCount: jaeger.data.length,
    spanCount: jaeger.spanCount,
    otlpPath,
    jaegerPath,
    snapshotJson,
  });
  fs.writeFileSync(reportPath, md, 'utf8');
  return { reportPath, jaegerPath, otlpPath, spanCount: jaeger.spanCount };
}
