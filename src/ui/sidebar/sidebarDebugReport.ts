import * as vscode from 'vscode';
import { AgentMode, MethodologyMode } from '../../infra/llm/types';
import { buildRedactedDebugReport, createJaegerDebugReportFiles } from '../../infra/platform/debugReport';
import { ModelController } from '../controllers/modelController';

export async function copySidebarDebugReport(
  modelsCtrl: ModelController,
  mode: AgentMode,
  methodology: MethodologyMode,
  extensionVersion: string
): Promise<void> {
  const report = await buildRedactedDebugReport({
    extensionVersion,
    selectedModelId: modelsCtrl.selectedModelId,
    loadedModelsCount: modelsCtrl.models.filter((m) => m.state === 'loaded').length,
    mode,
    methodology,
  });
  await vscode.env.clipboard.writeText(report);
  vscode.window.showInformationMessage('Studio Companion: Redacted debug report copied to clipboard.');
}

export async function createSidebarDebugReport(
  modelsCtrl: ModelController,
  mode: AgentMode,
  methodology: MethodologyMode,
  extensionVersion: string
): Promise<void> {
  const res = await createJaegerDebugReportFiles({
    extensionVersion,
    selectedModelId: modelsCtrl.selectedModelId,
    loadedModelsCount: modelsCtrl.models.filter((m) => m.state === 'loaded').length,
    mode,
    methodology,
  });
  await vscode.env.clipboard.writeText(res.jaegerPath);
  await vscode.window.showTextDocument(await vscode.workspace.openTextDocument(res.reportPath), { preview: false });
  void vscode.window
    .showInformationMessage(`Studio Companion: Debug report created (${res.spanCount} spans).`, 'Start Phoenix (uvx)', 'Open Phoenix UI')
    .then((pick) => {
      if (pick === 'Start Phoenix (uvx)') void vscode.commands.executeCommand('studioCompanion.launchPhoenix');
      else if (pick === 'Open Phoenix UI') void vscode.env.openExternal(vscode.Uri.parse('http://localhost:6006'));
    });
}
