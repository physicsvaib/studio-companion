import * as vscode from 'vscode';
import { renderSettingsPopoverHtml } from './settingsHtml';
import { ICON_ATTACH, ICON_MIC, ICON_PLUS, ICON_REFRESH, ICON_SEND, ICON_SESSIONS, ICON_SETTINGS } from './webviewIcons';

export function getNonce(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let out = '';
  for (let i = 0; i < 32; i++) out += chars.charAt(Math.floor(Math.random() * chars.length));
  return out;
}

export function getWebviewHtml(webview: vscode.Webview, extensionUri: vscode.Uri): string {
  const scriptUri = webview.asWebviewUri(vscode.Uri.joinPath(extensionUri, 'dist', 'webview.js'));
  const styleUri = webview.asWebviewUri(vscode.Uri.joinPath(extensionUri, 'dist', 'styles.css'));
  const nonce = getNonce();

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${webview.cspSource} data:; media-src ${webview.cspSource} data: blob:; style-src ${webview.cspSource}; script-src 'nonce-${nonce}';" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <link href="${styleUri}" rel="stylesheet" />
  <title>Studio Companion</title>
</head>
<body data-theme="default">
  <div id="dropOverlay" class="drop-overlay hidden"><div class="drop-box"><div class="drop-icon">+</div><div class="drop-title">Drop files to attach</div><div class="drop-sub">Files will be added to your prompt context</div></div></div>
  <header class="toolbar">
    <div class="model-row">
      <span id="statusDot" class="dot unloaded" title="Model status"></span>
      <select id="modelSelect" title="Select local model"><option value="">Loading models...</option></select>
      <button id="loadBtn" class="btn secondary mini" title="Load or unload model">Load</button>
      <div class="toolbar-icons">
        <button id="refreshBtn" class="btn icon" title="Refresh models" aria-label="Refresh models">${ICON_REFRESH}</button>
        <span class="toolbar-sep" aria-hidden="true"></span>
        <button id="sessionsBtn" class="btn icon" title="Past sessions (.studio_companion/scratch_pad/sessions)" aria-label="Past sessions">${ICON_SESSIONS}</button>
        <button id="settingsBtn" class="btn icon" title="Provider, Model, Performance &amp; Agent Settings" aria-label="Settings">${ICON_SETTINGS}</button>
        <button id="clearChatBtn" class="btn icon" title="New chat" aria-label="New chat">${ICON_PLUS}</button>
      </div>
    </div>
    <div class="mode-row">
      <select id="modeSelect" class="mode-select" title="Execution mode"><option value="readonly">Ask</option><option value="manual" selected>Agent</option><option value="auto">Auto</option><option value="probe">Probe</option><option value="express">Express</option><option value="harness">Harness</option><option value="udd">Peer Programming</option></select>
      <select id="methodologySelect" class="mode-select methodology-select" title="Development methodology (Standard, TDD, BDD, DDD, HDD)"><option value="standard" selected>Std</option><option value="tdd">TDD</option><option value="bdd">BDD</option><option value="ddd">DDD</option><option value="hdd">HDD</option></select>
    </div>
    ${renderSettingsPopoverHtml()}
    <div id="expressProgressBar" class="express-progress-bar hidden"><div class="epb-top"><span id="epbLabel">Task 1/1</span><span id="epbAttempt" class="epb-attempt">Attempt 1/3</span></div><div class="epb-track"><div id="epbFill" class="epb-fill"></div></div></div>
  </header>
  <div id="attentionBanner" class="attention-banner hidden"><span id="attentionText"></span><button id="attentionJumpBtn" type="button" class="btn primary mini">Jump</button><button id="attentionDismissBtn" type="button" class="btn ghost mini">✕</button></div>
  <main id="chatLog" class="chat-log">
    <div class="empty-state">
      <div class="empty-badge">LOCAL AI</div><div class="empty-title">Studio Companion</div>
      <div class="empty-sub">Use <code>@file</code>, <code>#persona</code>, <code>/push</code>, or drop images.</div>
      <div class="empty-actions">
        <button type="button" class="quick-pill" data-prompt="Explain what the active file does and highlight any potential issues.">Explain open file</button>
        <button type="button" class="quick-pill" data-prompt="Review the active file for bugs, edge cases, and error handling gaps.">Find bugs</button>
        <button type="button" class="quick-pill" data-prompt="Write comprehensive unit tests for the active file.">Write tests</button>
        <button type="button" class="quick-pill" data-prompt="How do I run and test this project?">How to run</button>
      </div>
    </div>
  </main>
  <div id="loadingGameCard" class="loading-game-card hidden"></div>
  <div id="liveStatus" class="live-status hidden"><span class="pulse-dot"></span><span id="livePhase" class="live-phase">WORKING</span><span id="liveStatusText" class="live-status-text">Working...</span><span id="liveTimer" class="live-timer">0.0s</span></div>
  <div id="changedFilesTray" class="changed-files-tray hidden"></div>
  <footer id="composer" class="composer">
    <div id="planEditBanner" class="plan-edit-banner hidden"><span>Editing Express Plan — describe what to add or change</span><button id="cancelPlanEditBtn" class="btn ghost mini">Cancel</button></div>
    <div id="atMenu" class="at-menu hidden"></div>
    <div class="voice-strip" role="toolbar" aria-label="Voice controls"><button id="micBtn" class="btn icon mic-btn" title="Voice input (record &amp; transcribe)" aria-label="Voice input">${ICON_MIC}</button><span class="toolbar-sep" aria-hidden="true"></span><button id="ttsBtn" class="btn icon mic-btn active" title="Voice ON (click to mute)" aria-label="Toggle voice">🔊</button><button id="ttsStopBtn" class="btn icon mic-btn" title="Stop speaking" aria-label="Stop speaking">⏹</button><select id="ttsSpeedSelect" class="mode-select tts-speed-select" title="Voice speed"><option value="0.75">0.75x</option><option value="1" selected>1x</option><option value="1.25">1.25x</option><option value="1.5">1.5x</option><option value="1.75">1.75x</option><option value="2">2x</option><option value="2.5">2.5x</option><option value="3">3x</option></select></div>
    <div class="composer-card">
      <div id="chipsRow" class="chips-row"></div>
      <textarea id="promptInput" rows="1" placeholder="Ask anything… (@ files, # persona, / commands)"></textarea>
      <div class="composer-bottom">
        <div class="left-actions">
          <div class="attach-menu-wrap">
            <button id="attachPlusBtn" type="button" class="btn icon attach-plus-btn" title="Attach files or selection" aria-label="Attach context">${ICON_ATTACH}</button>
            <div id="attachPopover" class="attach-popover hidden">
              <button id="pickFilesBtn" type="button" class="attach-menu-item"><span>Add workspace files…</span><span class="attach-menu-hint">@file</span></button>
              <button id="attachBtn" type="button" class="attach-menu-item"><span>Attach current selection</span><span class="attach-menu-hint">editor</span></button>
            </div>
          </div>
          <button id="contextMeterBtn" class="context-pill" title="Click for token breakdown &amp; compaction"><span class="meter-ring"><span id="meterFill" class="meter-fill"></span></span><span id="meterLabel">--</span></button>
        </div>
        <div class="right-actions">
          <button id="sendBtn" class="btn primary send-btn" title="Send message">${ICON_SEND}</button>
        </div>
      </div>
    </div>
    <div id="contextPopover" class="context-popover hidden">
      <div id="contextBreakdown" class="context-breakdown"></div>
      <div class="context-popover-actions"><button id="viewContextBtn" class="btn ghost mini" title="Inspect everything currently in the context window">View Context</button><button id="editContextLimitBtn" class="btn ghost mini" title="Open .studio_companion/config/context_config.json">Edit Limit</button><button id="compactNowBtn" class="btn secondary mini">Compact Now</button></div>
    </div>
  </footer>
  <script nonce="${nonce}" src="${scriptUri}"></script>
</body>
</html>`;
}
