import { createScrollManager } from './scrollManager';
import { renderEmptyState } from './emptyState';
import { setupDragAndDrop } from './dragDrop';
import { createAutocompleteController } from './autocomplete';
import { renderChips } from './chipsUi';
import { renderChangedFilesTray } from './changedFilesTray';
import { handleExtensionMessage } from './webviewHandlers';
import { createStreamController } from './streamState';
import { bindWebviewDomEvents } from './domEvents';
import { createPromptHistory } from './promptHistory';
import { initSettingsPanel, syncSettingsPanelModels } from './settingsPanel';
import { DEFAULT_PLACEHOLDER, FileChip, ImageChip, ModelItem, SLASH_COMMANDS, STEERING_PLACEHOLDER, SelectionAttachment } from './types';
import { resolveClientTransport } from './transport';
import { $, attachGlobalErrorHandlers, createJumpLatestButton, getAuxiliaryNodes, getWebviewUiRefs } from './webviewDomRefs';
import { renderModelSelector } from './modelSelectorUi';
import { createPromptSubmitter } from './promptSubmitter';
import { resetExpressProgress } from './expressProgressPanel';
import { createLoadingGameController } from './loadingGame';

const { api: vscode, transport } = resolveClientTransport();
attachGlobalErrorHandlers(vscode);
const refs = getWebviewUiRefs();
const { liveStatus, loadingGameCard, statusDot, changedFilesTray, planEditBanner, chipsRow, atMenu } = getAuxiliaryNodes();
const loadingGame = createLoadingGameController(loadingGameCard, vscode);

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

const scrollMgr = createScrollManager(refs.chatLog, (pinned) => jumpLatestBtn?.classList.toggle('hidden', pinned));
const jumpLatestBtn = createJumpLatestButton(refs.chatLog, liveStatus, () => scrollMgr.forceScrollToBottom());

const mdHooks = { onInsertCode: (code: string) => vscode.postMessage({ type: 'insertCode', code }), onRunInTerminal: (command: string) => vscode.postMessage({ type: 'runInTerminal', command }) };
let streamCtrl!: ReturnType<typeof createStreamController>;
let submitter!: ReturnType<typeof createPromptSubmitter>;
const promptHistory = createPromptHistory();
const appendHooks = {
  mdHooks, vscode, canRetry: () => Boolean(lastSentPrompt) && !streamCtrl.isGenerating(),
  onRetryLast: () => { if (lastSentPrompt && !streamCtrl.isGenerating()) submitter.submitText(lastSentPrompt); },
  onReusePrompt: (t: string) => prefillAndFocus(t),
};
streamCtrl = createStreamController({ refs, liveStatus, liveTimer: $<HTMLSpanElement>('liveTimer'), mdHooks, appendHooks, scrollToBottomIfPinned: () => scrollMgr.scrollToBottomIfPinned() });

const supersedeActiveActions = () => { while (activeActionContainers.length) activeActionContainers.pop()?.remove(); activePlanCardActions = null; };
const autoResize = () => { refs.promptInput.style.height = 'auto'; refs.promptInput.style.height = `${Math.min(160, Math.max(38, refs.promptInput.scrollHeight))}px`; };
const prefillAndFocus = (text: string) => { refs.promptInput.value = text; autoResize(); refs.promptInput.focus(); };
const setPlanEditMode = (enabled: boolean) => {
  if (enabled) supersedeActiveActions();
  planEditBanner.classList.toggle('hidden', !enabled);
  refs.promptInput.placeholder = enabled ? 'What should I add, remove, or change in this plan?' : (streamCtrl.isGenerating() ? STEERING_PLACEHOLDER : DEFAULT_PLACEHOLDER);
  if (enabled) refs.promptInput.focus();
};
const updateChips = () => renderChips(chipsRow, { activeFileChip, includeActiveFile, manualFiles, pendingSelection, attachedImages }, vscode, () => { pendingSelection = null; updateChips(); });
const ac = createAutocompleteController({ atMenu, promptInput: refs.promptInput, slashCommands: SLASH_COMMANDS, onResize: autoResize, onAttachPath: (filePath) => vscode.postMessage({ type: 'attachRelativePaths', paths: [filePath] }) });
submitter = createPromptSubmitter({
  refs, vscode, ac, promptHistory, appendHooks, isGenerating: streamCtrl.isGenerating,
  getWorkspaceFiles: () => workspaceFiles, getAttachedImages: () => attachedImages, getPendingSelection: () => pendingSelection,
  clearPendingSelection: () => { pendingSelection = null; }, setLastSentPrompt: (t) => { lastSentPrompt = t; },
  supersedeActiveActions, setPlanEditMode, autoResize, forceScrollToBottom: () => scrollMgr.forceScrollToBottom(), updateChips,
});

initSettingsPanel(vscode);
setupDragAndDrop($<HTMLDivElement>('dropOverlay'), (m) => vscode.postMessage(m));
bindWebviewDomEvents({
  refs, statusDot, contextPopover: $<HTMLDivElement>('contextPopover'), vscode, ac, promptHistory,
  isGenerating: streamCtrl.isGenerating, getModels: () => models, onSendPrompt: submitter.sendPrompt, onSetPlanEditMode: setPlanEditMode,
  onAutoResize: autoResize, onPrefillAndFocus: prefillAndFocus,
  onClearChat: () => { supersedeActiveActions(); toolCardEls.clear(); renderEmptyState(refs.chatLog, prefillAndFocus); refs.expressProgressBar.classList.add('hidden'); resetExpressProgress(); setPlanEditMode(false); streamCtrl.resetStream(); loadingGame.setGenerating(false); vscode.postMessage({ type: 'clearChat' }); },
});
renderEmptyState(refs.chatLog, prefillAndFocus);
transport.onMessage((data) => handleExtensionMessage(data, {
  refs, toolCardEls, appendHooks,
  cardCtx: { chatLog: refs.chatLog, vscode, registerAction: (el) => activeActionContainers.push(el), setPlanEditMode, prefillAndFocus, triggerPush: () => submitter.submitText('/push'), scrollToBottomIfPinned: () => scrollMgr.scrollToBottomIfPinned() },
  onModels: (list, selectedId) => { models = list; syncSettingsPanelModels(list); renderModelSelector(refs, statusDot, list, selectedId); },
  onWorkspaceFiles: (files) => { workspaceFiles = files; ac.setWorkspaceFiles(files); },
  onPersonas: (p) => ac.setPersonas(p),
  onAttachments: (m) => { activeFileChip = m.activeFile || null; includeActiveFile = Boolean(m.includeActiveFile); manualFiles = m.manualFiles || []; attachedImages = m.images || []; updateChips(); },
  onChangedFiles: (files) => renderChangedFilesTray(changedFilesTray, files, vscode),
  onSelection: (sel) => { pendingSelection = sel; updateChips(); },
  onShowEmptyState: () => renderEmptyState(refs.chatLog, prefillAndFocus),
  onResetStreamState: streamCtrl.resetStream, onReasoningToken: streamCtrl.onReasoningToken, onStreamToken: streamCtrl.onStreamToken,
  onAssistantTurnEnd: streamCtrl.onAssistantTurnEnd,
  onGenerationStart: (p) => { streamCtrl.onGenerationStart(p); loadingGame.setGenerating(true); },
  onGenerationEnd: () => { streamCtrl.onGenerationEnd(); loadingGame.setGenerating(false); },
  onStartTimer: streamCtrl.startTimer, onStopTimer: streamCtrl.stopTimer, isGenerating: streamCtrl.isGenerating, onAutoResize: autoResize,
  onForceScroll: () => scrollMgr.forceScrollToBottom(), onSeedPromptHistory: (items) => promptHistory.seedFromMessages(items),
  onSetActivePlanActions: (el) => { activePlanCardActions?.remove(); activePlanCardActions = el; },
  onUiSettings: (s) => loadingGame.applySettings(s), onLoadingGamePack: (p, id) => loadingGame.setPack(p, id),
}));
vscode.postMessage({ type: 'ready' });
