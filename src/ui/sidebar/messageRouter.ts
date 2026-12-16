import * as vscode from 'vscode';
import { AgentMode, MethodologyMode } from '../../infra/llm/types';
import { normalizeThemeName, writeThemeSelection } from '../../core/config/themeConfig';
import { runInSecondaryTerminal } from '../../tools/terminalRunner';
import { killTerminalProcess } from '../../tools/terminalExec';
import { logInfo, showLogs } from '../../core/logging/logger';
import { applyUiSettingUpdate } from './settingsSync';

export interface MessageRouterHost {
  onReady(): Promise<void>;
  setMode(mode: AgentMode): void;
  setMethodology(methodology: MethodologyMode): void;
  selectModel(modelId: string): void;
  refreshModels(): Promise<void>;
  loadModel(modelId: string): Promise<void>;
  unloadModel(instanceId: string): Promise<void>;
  toggleActiveFile(enabled: boolean): void;
  attachUris(uris: string[]): Promise<void>;
  attachDroppedContent(name: string, content: string): void;
  pickFiles(): Promise<void>;
  attachSelection(): void;
  emitWorkspaceFiles(): Promise<void>;
  emitPersonas(): Promise<void>;
  attachRelativePaths(paths: string[]): Promise<void>;
  removeFile(id: string): void;
  attachImage(name: string, mimeType: string, dataUrl: string): void;
  removeImage(id: string): void;
  insertCode(code: string): Promise<void>;
  openFile(path: string): Promise<void>;
  openHandoff(): Promise<void>;
  diffChangedFile(path: string): Promise<void>;
  keepChangedFile(path: string): void;
  undoChangedFile(path: string): Promise<void>;
  keepAllChangedFiles(): void;
  undoAllChangedFiles(): Promise<void>;
  approveExpressPlan(): Promise<void>;
  cancelExpressPlan(): void;
  pushExpressBranch(branchName: string): Promise<void>;
  resolveDoubt(answer: { skipped: boolean; selected: string[]; otherText: string }): void;
  resolveEscalation(d: { action: 'retry' | 'skip' | 'stop'; guidance?: string }): void;
  resolveApproval(callId: string, approved: boolean, alwaysAllow?: boolean, command?: string): Promise<void> | void;
  compactNow(focus: string): Promise<void>;
  openContextConfig(): Promise<void>;
  showSessions(): Promise<void>;
  revertTurn(turnId: string): Promise<void>;
  sendMessage(msg: Record<string, unknown>): Promise<void>;
  steerMessage(text: string): void;
  stopGeneration(): void;
  clearChat(): Promise<void>;
  toggleMic(): Promise<void>;
  post(msg: unknown): void;
  logWebviewError(message: string, stack?: string): void;
}

export async function routeWebviewMessage(
  host: MessageRouterHost,
  msg: Record<string, unknown>
): Promise<void> {
  const t = String(msg.type || '');
  if (t && !['ready', 'listWorkspaceFiles', 'listPersonas', 'openLogs', 'webviewError'].includes(t)) logInfo('Webview', `action=${t}`);
  switch (msg.type) {
    case 'ready': await host.onReady(); break;
    case 'setMode': host.setMode((msg.mode as AgentMode) || 'manual'); break;
    case 'setMethodology': host.setMethodology((msg.methodology as MethodologyMode) || 'standard'); break;
    case 'setTheme': {
      const cfg = await writeThemeSelection(normalizeThemeName(String(msg.theme || '')));
      host.post({ type: 'themeChanged', theme: cfg.theme, fontFamily: cfg.fontFamily, overrides: cfg.overrides });
      break;
    }
    case 'updateSetting':
      await applyUiSettingUpdate(String(msg.key || ''), msg.value, (m) => host.post(m), () => host.refreshModels());
      break;
    case 'doubtResponse':
      host.resolveDoubt({
        skipped: Boolean(msg.skipped),
        selected: Array.isArray(msg.selected) ? msg.selected.map(String) : [],
        otherText: String(msg.otherText || ''),
      });
      break;
    case 'pushExpressBranch': await host.pushExpressBranch(String(msg.branchName || '')); break;
    case 'runInTerminal': runInSecondaryTerminal(String(msg.command || '')); break;
    case 'steerMessage': host.steerMessage(String(msg.text || '')); break;
    case 'selectModel': host.selectModel(String(msg.modelId || '')); break;
    case 'refreshModels': await host.refreshModels(); break;
    case 'loadModel': await host.loadModel(String(msg.modelId || '')); break;
    case 'unloadModel': await host.unloadModel(String(msg.instanceId || '')); break;
    case 'toggleActiveFile': host.toggleActiveFile(Boolean(msg.enabled)); break;
    case 'attachUris': await host.attachUris((msg.uris as string[]) || []); break;
    case 'attachDroppedContent': host.attachDroppedContent(String(msg.name || 'dropped.txt'), String(msg.content || '')); break;
    case 'pickFiles': await host.pickFiles(); break;
    case 'attachSelection': host.attachSelection(); break;
    case 'listWorkspaceFiles': await host.emitWorkspaceFiles(); break;
    case 'listPersonas': await host.emitPersonas(); break;
    case 'attachRelativePaths': await host.attachRelativePaths(Array.isArray(msg.paths) ? msg.paths.map(String) : []); break;
    case 'removeFile': host.removeFile(String(msg.id || '')); break;
    case 'attachImage': host.attachImage(String(msg.name || 'image.png'), String(msg.mimeType || 'image/png'), String(msg.dataUrl || '')); break;
    case 'removeImage': host.removeImage(String(msg.id || '')); break;
    case 'insertCode': await host.insertCode(String(msg.code || '')); break;
    case 'openFile': await host.openFile(String(msg.path || '')); break;
    case 'openHandoff': await host.openHandoff(); break;
    case 'diffChangedFile': await host.diffChangedFile(String(msg.filePath || '')); break;
    case 'keepChangedFile': host.keepChangedFile(String(msg.filePath || '')); break;
    case 'undoChangedFile': await host.undoChangedFile(String(msg.filePath || '')); break;
    case 'keepAllChangedFiles': host.keepAllChangedFiles(); break;
    case 'undoAllChangedFiles': await host.undoAllChangedFiles(); break;
    case 'approveExpressPlan': await host.approveExpressPlan(); break;
    case 'cancelExpressPlan': host.cancelExpressPlan(); break;
    case 'escalationResponse':
      host.resolveEscalation({
        action: msg.action as 'retry' | 'skip' | 'stop',
        guidance: msg.guidance ? String(msg.guidance) : undefined,
      });
      break;
    case 'compactNow': await host.compactNow(String(msg.focus || '')); break;
    case 'openContextConfig': await host.openContextConfig(); break;
    case 'showSessions': await host.showSessions(); break;
    case 'revertTurn': await host.revertTurn(String(msg.turnId || '')); break;
    case 'sendMessage': await host.sendMessage(msg); break;
    case 'stopGeneration': host.stopGeneration(); break;
    case 'approvalResponse': await host.resolveApproval(String(msg.callId || ''), Boolean(msg.approved), Boolean(msg.alwaysAllow), msg.command ? String(msg.command) : undefined); break;
    case 'killTerminal': killTerminalProcess(String(msg.callId || '')); break;
    case 'clearChat': await host.clearChat(); break;
    case 'openLogs': showLogs(); break;
    case 'toggleMic': await host.toggleMic(); break;
    case 'webviewError':
      host.logWebviewError(String(msg.message || 'Unknown webview error'), msg.stack ? String(msg.stack) : undefined);
      break;
  }
}

export function showWebviewErrorToast(message: string): void {
  void vscode.window
    .showErrorMessage(`Studio Companion UI Error: ${message}`, 'Open Logs')
    .then((picked) => {
      if (picked === 'Open Logs') showLogs();
    });
}
