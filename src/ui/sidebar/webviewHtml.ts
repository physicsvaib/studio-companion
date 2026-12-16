import * as vscode from 'vscode';
import { renderSettingsPopoverHtml } from './settingsHtml';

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
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${webview.cspSource} data:; style-src ${webview.cspSource}; script-src 'nonce-${nonce}';" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <link href="${styleUri}" rel="stylesheet" />
  <title>Studio Companion</title>
</head>
<body data-theme="default">
  <div id="dropOverlay" class="drop-overlay hidden">
    <div class="drop-box"><div class="drop-icon">+</div><div class="drop-title">Drop files to attach</div><div class="drop-sub">Files will be added to your prompt context</div></div>
  </div>

  <header class="toolbar">
    <div class="model-row">
      <span id="statusDot" class="dot unloaded" title="Model status"></span>
      <select id="modelSelect" title="Select local model"><option value="">Loading models...</option></select>
      <button id="loadBtn" class="btn secondary mini" title="Load or unload model">Load</button>
      <div class="toolbar-icons">
        <button id="refreshBtn" class="btn icon" title="Refresh models" aria-label="Refresh models">
          <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M13.5 2v4h-4l1.5-1.5A4.5 4.5 0 1 0 12.4 9h1.5a6 6 0 1 1-1.9-5.5L13.5 2z"/></svg>
        </button>
        <span class="toolbar-sep" aria-hidden="true"></span>
        <button id="sessionsBtn" class="btn icon" title="Past sessions (.studio_companion/scratch_pad/sessions)" aria-label="Past sessions">
          <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M8 1.5a6.5 6.5 0 1 0 6.5 6.5A6.51 6.51 0 0 0 8 1.5zm0 11.7A5.2 5.2 0 1 1 13.2 8 5.21 5.21 0 0 1 8 13.2zm.65-8.45H7.35v3.9l3.38 2.03.67-1.1-2.75-1.63V4.75z"/></svg>
        </button>
        <button id="settingsBtn" class="btn icon" title="Provider, Model, Performance &amp; Agent Settings" aria-label="Settings">
          <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M9.1 1.5l.4 1.6c.4.1.8.3 1.1.5l1.5-.8 1.1 1.1-.8 1.5c.2.3.4.7.5 1.1l1.6.4v1.6l-1.6.4c-.1.4-.3.8-.5 1.1l.8 1.5-1.1 1.1-1.5-.8c-.3.2-.7.4-1.1.5l-.4 1.6H6.9l-.4-1.6c-.4-.1-.8-.3-1.1-.5l-1.5.8-1.1-1.1.8-1.5c-.2-.3-.4-.7-.5-1.1l-1.6-.4V6.9l1.6-.4c.1-.4.3-.8.5-1.1l-.8-1.5 1.1-1.1 1.5.8c.3-.2.7-.4 1.1-.5l.4-1.6h2.2zM8 5.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z"/></svg>
        </button>
        <button id="clearChatBtn" class="btn icon" title="New chat" aria-label="New chat">
          <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M7 2v5H2v2h5v5h2V9h5V7H9V2H7z"/></svg>
        </button>
      </div>
    </div>
    ${renderSettingsPopoverHtml()}
    <div id="expressProgressBar" class="express-progress-bar hidden">
      <div class="epb-top"><span id="epbLabel">Task 1/1</span><span id="epbAttempt" class="epb-attempt">Attempt 1/3</span></div>
      <div class="epb-track"><div id="epbFill" class="epb-fill"></div></div>
    </div>
  </header>

  <div id="attentionBanner" class="attention-banner hidden"><span id="attentionText"></span><button id="attentionJumpBtn" type="button" class="btn primary mini">Jump</button><button id="attentionDismissBtn" type="button" class="btn ghost mini">✕</button></div>
  <main id="chatLog" class="chat-log">
    <div class="empty-state">
      <div class="empty-badge">LOCAL AI</div>
      <div class="empty-title">Studio Companion</div>
      <div class="empty-sub">Use <code>@file</code>, <code>#persona</code>, <code>/push</code>, or drop images.</div>
      <div class="empty-actions">
        <button type="button" class="quick-pill" data-prompt="Explain what the active file does and highlight any potential issues.">Explain open file</button>
        <button type="button" class="quick-pill" data-prompt="Review the active file for bugs, edge cases, and error handling gaps.">Find bugs</button>
        <button type="button" class="quick-pill" data-prompt="Write comprehensive unit tests for the active file.">Write tests</button>
        <button type="button" class="quick-pill" data-prompt="How do I run and test this project?">How to run</button>
      </div>
    </div>
  </main>

  <div id="liveStatus" class="live-status hidden">
    <span class="pulse-dot"></span><span id="livePhase" class="live-phase">WORKING</span>
    <span id="liveStatusText" class="live-status-text">Working...</span><span id="liveTimer" class="live-timer">0.0s</span>
  </div>
  <div id="changedFilesTray" class="changed-files-tray hidden"></div>

  <footer id="composer" class="composer">
    <div id="planEditBanner" class="plan-edit-banner hidden">
      <span>Editing Express Plan — describe what to add or change</span>
      <button id="cancelPlanEditBtn" class="btn ghost mini">Cancel</button>
    </div>
    <div id="atMenu" class="at-menu hidden"></div>
    <div class="composer-card">
      <div id="chipsRow" class="chips-row"></div>
      <textarea id="promptInput" rows="1" placeholder="Ask anything… (@ files, # persona, / commands)"></textarea>
      <div class="composer-bottom">
        <div class="left-actions">
          <div class="attach-menu-wrap">
            <button id="attachPlusBtn" type="button" class="btn icon attach-plus-btn" title="Attach files or selection" aria-label="Attach context">
              <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M8 2a.75.75 0 0 1 .75.75v4.5h4.5a.75.75 0 0 1 0 1.5h-4.5v4.5a.75.75 0 0 1-1.5 0v-4.5h-4.5a.75.75 0 0 1 0-1.5h4.5v-4.5A.75.75 0 0 1 8 2z"/></svg>
            </button>
            <div id="attachPopover" class="attach-popover hidden">
              <button id="pickFilesBtn" type="button" class="attach-menu-item"><span>Add workspace files…</span><span class="attach-menu-hint">@file</span></button>
              <button id="attachBtn" type="button" class="attach-menu-item"><span>Attach current selection</span><span class="attach-menu-hint">editor</span></button>
            </div>
          </div>
          <select id="modeSelect" class="mode-select" title="Execution mode">
            <option value="readonly">Ask</option><option value="manual" selected>Agent</option><option value="auto">Auto</option><option value="probe">Probe</option><option value="express">Express</option><option value="harness">Harness</option>
          </select>
          <select id="methodologySelect" class="mode-select methodology-select" title="Development methodology (Standard, TDD, BDD, DDD, HDD)">
            <option value="standard" selected>Std</option><option value="tdd">TDD</option><option value="bdd">BDD</option><option value="ddd">DDD</option><option value="hdd">HDD</option>
          </select>
        </div>
        <div class="right-actions">
          <button id="contextMeterBtn" class="context-pill" title="Click for token breakdown &amp; compaction">
            <span class="meter-ring"><span id="meterFill" class="meter-fill"></span></span><span id="meterLabel">--</span>
          </button>
          <button id="micBtn" class="btn icon mic-btn" title="Voice input (record &amp; transcribe)" aria-label="Voice input">
            <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M8 1a2.5 2.5 0 0 0-2.5 2.5v4a2.5 2.5 0 0 0 5 0v-4A2.5 2.5 0 0 0 8 1zm-4 6.5a.5.5 0 0 0-1 0A5 5 0 0 0 7.5 12.47V14.5H5.5a.5.5 0 0 0 0 1h5a.5.5 0 0 0 0-1H8.5v-2.03A5 5 0 0 0 13 7.5a.5.5 0 0 0-1 0 4 4 0 0 1-8 0z"/></svg>
          </button>
          <button id="sendBtn" class="btn primary send-btn" title="Send message">
            <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M1.5 1.5l13 6.5-13 6.5 2-5.5 6-1-6-1-2-5.5z"/></svg>
          </button>
        </div>
      </div>
    </div>
    <div id="contextPopover" class="context-popover hidden">
      <div id="contextBreakdown" class="context-breakdown"></div>
      <div class="context-popover-actions">
        <button id="editContextLimitBtn" class="btn ghost mini" title="Open .studio_companion/config/context_config.json">Edit Limit</button>
        <button id="compactNowBtn" class="btn secondary mini">Compact Now</button>
      </div>
    </div>
  </footer>
  <script nonce="${nonce}" src="${scriptUri}"></script>
</body>
</html>`;
}
