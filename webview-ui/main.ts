import { createScrollManager } from './scrollManager';
import { renderEmptyState } from './emptyState';
import { collapseOlderToolCards } from './toolCards';
import { setupDragAndDrop } from './dragDrop';
import { createAutocompleteController } from './autocomplete';
import { renderChips } from './chipsUi';
import { renderChangedFilesTray } from './changedFilesTray';
import { appendChatMessage } from './sessionRestore';
import { handleExtensionMessage } from './webviewHandlers';
import { createStreamController } from './streamState';
import { bindWebviewDomEvents } from './domEvents';
import { createPromptHistory } from './promptHistory';
import { initSettingsPanel, syncSettingsPanelModels } from './settingsPanel';
import { AgentMode, DEFAULT_PLACEHOLDER, FileChip, ImageChip, ModelItem, SLASH_COMMANDS, STEERING_PLACEHOLDER, SelectionAttachment } from './types';

declare function acquireVsCodeApi(): { postMessage(msg: unknown): void };
const vscode = acquireVsCodeApi();

window.addEventListener('error', (ev) => {
  vscode.postMessage({ type: 'webviewError', message: ev.message || 'Uncaught webview error', stack: ev.error?.stack });
});
window.addEventListener('unhandledrejection', (ev) => {
  const r = ev.reason;
  vscode.postMessage({ type: 'webviewError', message: r instanceof Error ? r.message : String(r || 'Unhandled rejection'), stack: r instanceof Error ? r.stack : undefined });
});

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const refs = {
  modelSelect: $<HTMLSelectElement>('modelSelect'), loadBtn: $<HTMLButtonElement>('loadBtn'),
  modeSelect: $<HTMLSelectElement>('modeSelect'), methodologySelect: $<HTMLSelectElement>('methodologySelect'),
  chatLog: $<HTMLElement>('chatLog'), livePhase: $<HTMLSpanElement>('livePhase'), liveStatusText: $<HTMLSpanElement>('liveStatusText'),
  expressProgressBar: $<HTMLDivElement>('expressProgressBar'), epbLabel: $<HTMLSpanElement>('epbLabel'),
  epbAttempt: $<HTMLSpanElement>('epbAttempt'), epbFill: $<HTMLDivElement>('epbFill'),
  micBtn: $<HTMLButtonElement>('micBtn'), sendBtn: $<HTMLButtonElement>('sendBtn'),
  promptInput: $<HTMLTextAreaElement>('promptInput'), contextMeterBtn: $<HTMLButtonElement>('contextMeterBtn'),
  meterFill: $<HTMLSpanElement>('meterFill'), meterLabel: $<HTMLSpanElement>('meterLabel'),
  contextBreakdown: $<HTMLDivElement>('contextBreakdown'), compactNowBtn: $<HTMLButtonElement>('compactNowBtn'),
};
const liveStatus = $<HTMLDivElement>('liveStatus');
const statusDot = $<HTMLSpanElement>('statusDot');
const changedFilesTray = $<HTMLDivElement>('changedFilesTray');
const planEditBanner = $<HTMLDivElement>('planEditBanner');
const chipsRow = $<HTMLDivElement>('chipsRow');
const atMenu = $<HTMLDivElement>('atMenu');

let models: ModelItem[] = [];
let pendingSelection: SelectionAttachment | null = null;
let activeFileChip: FileChip | null = null;
let includeActiveFile = true;
let manualFiles: FileChip[] = [];
let attachedImages: ImageChip[] = [];
let workspaceFiles: string[] = [];
let lastSentPrompt = '';
let activePlanCardActions: HTMLElement | null = null;
const activeActionContainers: HTMLElement[] = [];
const toolCardEls = new Map<string, HTMLDetailsElement>();

const jumpLatestBtn = document.createElement('button');
jumpLatestBtn.type = 'button';
jumpLatestBtn.className = 'jump-latest-btn hidden';
jumpLatestBtn.textContent = '↓ Jump to latest';
refs.chatLog.parentElement?.insertBefore(jumpLatestBtn, liveStatus);
const scrollMgr = createScrollManager(refs.chatLog, (pinned) => jumpLatestBtn.classList.toggle('hidden', pinned));
jumpLatestBtn.addEventListener('click', () => scrollMgr.forceScrollToBottom());

const mdHooks = {
  onInsertCode: (code: string) => vscode.postMessage({ type: 'insertCode', code }),
  onRunInTerminal: (command: string) => vscode.postMessage({ type: 'runInTerminal', command }),
};
let streamCtrl!: ReturnType<typeof createStreamController>;
const promptHistory = createPromptHistory();
const appendHooks = {
  mdHooks, vscode,
  canRetry: () => Boolean(lastSentPrompt) && !streamCtrl.isGenerating(),
  onRetryLast: () => { if (lastSentPrompt && !streamCtrl.isGenerating()) submitText(lastSentPrompt); },
  onReusePrompt: (t: string) => prefillAndFocus(t),
};
streamCtrl = createStreamController({
  refs, liveStatus, liveTimer: $<HTMLSpanElement>('liveTimer'), mdHooks, appendHooks,
  scrollToBottomIfPinned: () => scrollMgr.scrollToBottomIfPinned(),
});

const supersedeActiveActions = () => { while (activeActionContainers.length) activeActionContainers.pop()?.remove(); activePlanCardActions = null; };
const autoResize = () => { refs.promptInput.style.height = 'auto'; refs.promptInput.style.height = `${Math.min(160, Math.max(40, refs.promptInput.scrollHeight))}px`; };
const prefillAndFocus = (text: string) => { refs.promptInput.value = text; autoResize(); refs.promptInput.focus(); };
const setPlanEditMode = (enabled: boolean) => {
  if (enabled) supersedeActiveActions();
  planEditBanner.classList.toggle('hidden', !enabled);
  refs.promptInput.placeholder = enabled ? 'What should I add, remove, or change in this plan?' : (streamCtrl.isGenerating() ? STEERING_PLACEHOLDER : DEFAULT_PLACEHOLDER);
  if (enabled) refs.promptInput.focus();
};
const updateChips = () => renderChips(chipsRow, { activeFileChip, includeActiveFile, manualFiles, pendingSelection, attachedImages }, vscode, () => {
  pendingSelection = null; updateChips();
});
const ac = createAutocompleteController({
  atMenu, promptInput: refs.promptInput, slashCommands: SLASH_COMMANDS, onResize: autoResize,
  onAttachPath: (filePath) => vscode.postMessage({ type: 'attachRelativePaths', paths: [filePath] }),
});

function submitText(text: string) {
  supersedeActiveActions();
  collapseOlderToolCards(refs.chatLog);
  ac.hide();
  lastSentPrompt = text;
  promptHistory.push(text);
  setPlanEditMode(false);
  appendChatMessage(refs.chatLog, 'user', text, appendHooks);
  scrollMgr.forceScrollToBottom();
  vscode.postMessage({ type: 'sendMessage', modelId: refs.modelSelect.value, mode: refs.modeSelect.value as AgentMode, methodology: refs.methodologySelect.value, text, attachment: pendingSelection });
  pendingSelection = null;
  updateChips();
}

function sendPrompt(fromEnter = false) {
  const raw = refs.promptInput.value.trim();
  if (streamCtrl.isGenerating()) {
    if (fromEnter && raw) {
      appendChatMessage(refs.chatLog, 'user', `[Steering] ${raw}`, appendHooks);
      refs.promptInput.value = ''; autoResize(); scrollMgr.forceScrollToBottom();
      vscode.postMessage({ type: 'steerMessage', text: raw });
    } else vscode.postMessage({ type: 'stopGeneration' });
    return;
  }
  if (!raw && attachedImages.length === 0) return;
  const text = raw || 'Describe or analyze the attached image(s).';
  const atPaths = Array.from(new Set([...text.matchAll(/(?:^|\s)@([^\s@]+)/g)].map((m) => workspaceFiles.find((f) => f.toLowerCase() === m[1].toLowerCase())).filter((x): x is string => Boolean(x))));
  if (atPaths.length) vscode.postMessage({ type: 'attachRelativePaths', paths: atPaths });
  refs.promptInput.value = ''; autoResize(); submitText(text);
}

initSettingsPanel(vscode);
setupDragAndDrop($<HTMLDivElement>('dropOverlay'), (m) => vscode.postMessage(m));
bindWebviewDomEvents({
  refs, statusDot, contextPopover: $<HTMLDivElement>('contextPopover'), vscode, ac, promptHistory,
  isGenerating: streamCtrl.isGenerating, getModels: () => models, onSendPrompt: sendPrompt, onSetPlanEditMode: setPlanEditMode,
  onAutoResize: autoResize, onPrefillAndFocus: prefillAndFocus,
  onClearChat: () => {
    supersedeActiveActions(); toolCardEls.clear(); renderEmptyState(refs.chatLog, prefillAndFocus);
    refs.expressProgressBar.classList.add('hidden'); setPlanEditMode(false); streamCtrl.resetStream();
    vscode.postMessage({ type: 'clearChat' });
  },
});

renderEmptyState(refs.chatLog, prefillAndFocus);
window.addEventListener('message', (event) => handleExtensionMessage(event.data, {
  refs, toolCardEls, appendHooks,
  cardCtx: {
    chatLog: refs.chatLog, vscode, registerAction: (el) => activeActionContainers.push(el),
    setPlanEditMode, prefillAndFocus, triggerPush: () => submitText('/push'),
    scrollToBottomIfPinned: () => scrollMgr.scrollToBottomIfPinned(),
  },
  onModels: (list, selectedId) => {
    models = list;
    syncSettingsPanelModels(list);
    refs.modelSelect.replaceChildren(...(list.length ? list.map((m) => { const o = document.createElement('option'); o.value = m.id; o.textContent = `${m.state === 'loaded' ? '● ' : '○ '}${m.id}`; return o; }) : [Object.assign(document.createElement('option'), { value: '', textContent: 'No models found' })]));
    if (selectedId && list.some((m) => m.id === selectedId)) refs.modelSelect.value = selectedId;
    const sel = list.find((m) => m.id === refs.modelSelect.value);
    statusDot.className = `dot ${sel?.state === 'loaded' ? 'loaded' : 'unloaded'}`;
    refs.loadBtn.textContent = sel?.state === 'loaded' ? 'Unload' : 'Load';
    refs.loadBtn.disabled = !sel;
  },
  onWorkspaceFiles: (files) => { workspaceFiles = files; ac.setWorkspaceFiles(files); },
  onPersonas: (p) => ac.setPersonas(p),
  onAttachments: (m) => { activeFileChip = m.activeFile || null; includeActiveFile = Boolean(m.includeActiveFile); manualFiles = m.manualFiles || []; attachedImages = m.images || []; updateChips(); },
  onChangedFiles: (files) => renderChangedFilesTray(changedFilesTray, files, vscode),
  onSelection: (sel) => { pendingSelection = sel; updateChips(); },
  onShowEmptyState: () => renderEmptyState(refs.chatLog, prefillAndFocus),
  onResetStreamState: streamCtrl.resetStream, onReasoningToken: streamCtrl.onReasoningToken,
  onStreamToken: streamCtrl.onStreamToken, onAssistantTurnEnd: streamCtrl.onAssistantTurnEnd,
  onGenerationStart: streamCtrl.onGenerationStart, onGenerationEnd: streamCtrl.onGenerationEnd,
  onStartTimer: streamCtrl.startTimer, onStopTimer: streamCtrl.stopTimer,
  isGenerating: streamCtrl.isGenerating, onAutoResize: autoResize,
  onForceScroll: () => scrollMgr.forceScrollToBottom(), onSeedPromptHistory: (items) => promptHistory.seedFromMessages(items),
  onSetActivePlanActions: (el) => { activePlanCardActions?.remove(); activePlanCardActions = el; },
}));
vscode.postMessage({ type: 'ready' });
