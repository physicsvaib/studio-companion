import type { VsCodeApi } from './types';
import type { WebviewUiRefs } from './webviewTypes';

export const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

export function attachGlobalErrorHandlers(vscode: VsCodeApi): void {
  window.addEventListener('error', (ev) => {
    vscode.postMessage({ type: 'webviewError', message: ev.message || 'Uncaught webview error', stack: ev.error?.stack });
  });
  window.addEventListener('unhandledrejection', (ev) => {
    const r = ev.reason;
    vscode.postMessage({
      type: 'webviewError',
      message: r instanceof Error ? r.message : String(r || 'Unhandled rejection'),
      stack: r instanceof Error ? r.stack : undefined,
    });
  });
}

export function getWebviewUiRefs(): WebviewUiRefs {
  return {
    modelSelect: $<HTMLSelectElement>('modelSelect'),
    loadBtn: $<HTMLButtonElement>('loadBtn'),
    modeSelect: $<HTMLSelectElement>('modeSelect'),
    methodologySelect: $<HTMLSelectElement>('methodologySelect'),
    chatLog: $<HTMLElement>('chatLog'),
    livePhase: $<HTMLSpanElement>('livePhase'),
    liveStatusText: $<HTMLSpanElement>('liveStatusText'),
    expressProgressBar: $<HTMLDivElement>('expressProgressBar'),
    epbLabel: $<HTMLSpanElement>('epbLabel'),
    epbAttempt: $<HTMLSpanElement>('epbAttempt'),
    epbFill: $<HTMLDivElement>('epbFill'),
    micBtn: $<HTMLButtonElement>('micBtn'),
    ttsBtn: $<HTMLButtonElement>('ttsBtn'),
    ttsStopBtn: $<HTMLButtonElement>('ttsStopBtn'),
    ttsSpeedSelect: $<HTMLSelectElement>('ttsSpeedSelect'),
    sendBtn: $<HTMLButtonElement>('sendBtn'),
    promptInput: $<HTMLTextAreaElement>('promptInput'),
    contextMeterBtn: $<HTMLButtonElement>('contextMeterBtn'),
    meterFill: $<HTMLSpanElement>('meterFill'),
    meterLabel: $<HTMLSpanElement>('meterLabel'),
    contextBreakdown: $<HTMLDivElement>('contextBreakdown'),
    compactNowBtn: $<HTMLButtonElement>('compactNowBtn'),
  };
}

export function getAuxiliaryNodes() {
  return {
    liveStatus: $<HTMLDivElement>('liveStatus'),
    loadingGameCard: $<HTMLDivElement>('loadingGameCard'),
    statusDot: $<HTMLSpanElement>('statusDot'),
    changedFilesTray: $<HTMLDivElement>('changedFilesTray'),
    planEditBanner: $<HTMLDivElement>('planEditBanner'),
    chipsRow: $<HTMLDivElement>('chipsRow'),
    atMenu: $<HTMLDivElement>('atMenu'),
  };
}

export function createJumpLatestButton(chatLog: HTMLElement, liveStatus: HTMLElement, onClick: () => void): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'jump-latest-btn hidden';
  btn.textContent = '↓ Jump to latest';
  chatLog.parentElement?.insertBefore(btn, liveStatus);
  btn.addEventListener('click', onClick);
  return btn;
}
