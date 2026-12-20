import { setTtsEnabled, setTtsSpeed, stopTts } from '../controllers/ttsController';
import * as vscode from 'vscode';
import { AgentMode, MethodologyMode } from '../../infra/llm/types';
import { normalizeThemeName, writeThemeSelection } from '../../core/config/themeConfig';
import { runInSecondaryTerminal } from '../../tools/terminalRunner';
import { killTerminalProcess } from '../../tools/terminalExec';
import { logInfo, showLogs } from '../../core/logging/logger';
import { applyUiSettingUpdate } from './settingsSync';
import { MessageRouterHost } from './messageRouterTypes';

export { MessageRouterHost } from './messageRouterTypes';

export async function routeWebviewMessage(
  host: MessageRouterHost,
  msg: Record<string, unknown>
): Promise<void> {
  const t = String(msg.type || '');
  if (t && !['ready', 'listWorkspaceFiles', 'listPersonas', 'openLogs', 'webviewError', 'ttsLog'].includes(t)) logInfo('Webview', `action=${t}`);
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
      if (msg.key === 'enableLoadingGame' && msg.value === true) void host.refreshLoadingGame();
      break;
    case 'refreshLoadingGame': await host.refreshLoadingGame(typeof msg.mode === 'string' ? msg.mode : undefined, typeof msg.requestId === 'number' ? msg.requestId : undefined); break;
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
      host.resolveEscalation({ action: msg.action as 'retry' | 'skip' | 'stop', guidance: msg.guidance ? String(msg.guidance) : undefined });
      break;
    case 'compactNow': await host.compactNow(String(msg.focus || '')); break;
    case 'openContextConfig': await host.openContextConfig(); break; case 'viewContext': await host.viewContext(); break;
    case 'showSessions': await host.showSessions(); break;
    case 'revertTurn': await host.revertTurn(String(msg.turnId || '')); break;
    case 'sendMessage': await host.sendMessage(msg); break;
    case 'stopGeneration': host.stopGeneration(); break;
    case 'approvalResponse': await host.resolveApproval(String(msg.callId || ''), Boolean(msg.approved), Boolean(msg.alwaysAllow), msg.command ? String(msg.command) : undefined); break;
    case 'killTerminal': killTerminalProcess(String(msg.callId || '')); break;
    case 'clearChat': await host.clearChat(); break;
    case 'openLogs': showLogs(); break;
    case 'openExternal': { const u = String(msg.url || ''); if (/^https?:\/\//i.test(u)) void vscode.env.openExternal(vscode.Uri.parse(u)); break; }
    case 'toggleMic': await host.toggleMic(); break;
    case 'ttsToggle': setTtsEnabled(Boolean(msg.enabled), (m) => host.post(m)); break;
    case 'ttsSpeed': setTtsSpeed(Number(msg.speed), (m) => host.post(m)); break;
    case 'ttsStop': stopTts((m) => host.post(m)); break;
    case 'ttsLog': logInfo('TTS:Webview', `${String(msg.event || '')} ${String(msg.detail || '')}`); break;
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
