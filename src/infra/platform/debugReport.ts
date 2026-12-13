import * as os from 'os';
import * as vscode from 'vscode';
import { readContextConfig } from '../../core/config/contextConfig';

export async function buildRedactedDebugReport(opts: {
  extensionVersion: string;
  selectedModelId: string;
  loadedModelsCount: number;
  mode: string;
  methodology: string;
}): Promise<string> {
  const cfg = vscode.workspace.getConfiguration('studioCompanion');
  const ctxCfg = await readContextConfig();
  const baseUrl = cfg.get<string>('baseUrl') || 'http://localhost:1234';
  const hasToken = Boolean((cfg.get<string>('apiToken') || '').trim());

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
      baseUrl,
      apiTokenConfigured: hasToken ? '[REDACTED]' : false,
      selectedModelId: opts.selectedModelId || 'none',
      loadedModelsCount: opts.loadedModelsCount,
    },
    activeState: { mode: opts.mode, methodology: opts.methodology },
    contextConfig: ctxCfg,
  };
  return JSON.stringify(report, null, 2);
}
