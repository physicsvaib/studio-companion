import { collapseOlderToolCards } from './toolCards';
import { appendChatMessage } from './sessionRestore';
import type { AppendHooks } from './sessionRestore';
import type { AutocompleteController } from './autocomplete';
import type { PromptHistoryController } from './promptHistory';
import type { AgentMode, ImageChip, SelectionAttachment, VsCodeApi } from './types';
import type { WebviewUiRefs } from './webviewTypes';

export function createPromptSubmitter(opts: {
  refs: WebviewUiRefs;
  vscode: VsCodeApi;
  ac: AutocompleteController;
  promptHistory: PromptHistoryController;
  appendHooks: AppendHooks;
  isGenerating: () => boolean;
  getWorkspaceFiles: () => string[];
  getAttachedImages: () => ImageChip[];
  getPendingSelection: () => SelectionAttachment | null;
  clearPendingSelection: () => void;
  setLastSentPrompt: (text: string) => void;
  supersedeActiveActions: () => void;
  setPlanEditMode: (enabled: boolean) => void;
  autoResize: () => void;
  forceScrollToBottom: () => void;
  updateChips: () => void;
}) {
  const submitText = (text: string) => {
    opts.supersedeActiveActions();
    collapseOlderToolCards(opts.refs.chatLog);
    opts.ac.hide();
    opts.setLastSentPrompt(text);
    opts.promptHistory.push(text);
    opts.setPlanEditMode(false);
    appendChatMessage(opts.refs.chatLog, 'user', text, opts.appendHooks);
    opts.forceScrollToBottom();
    opts.vscode.postMessage({
      type: 'sendMessage',
      modelId: opts.refs.modelSelect.value,
      mode: opts.refs.modeSelect.value as AgentMode,
      methodology: opts.refs.methodologySelect.value,
      text,
      attachment: opts.getPendingSelection(),
    });
    opts.clearPendingSelection();
    opts.updateChips();
  };

  const sendPrompt = (fromEnter = false) => {
    const raw = opts.refs.promptInput.value.trim();
    if (opts.isGenerating()) {
      if (fromEnter && raw) {
        appendChatMessage(opts.refs.chatLog, 'user', `[Steering] ${raw}`, opts.appendHooks);
        opts.refs.promptInput.value = '';
        opts.autoResize();
        opts.forceScrollToBottom();
        opts.vscode.postMessage({ type: 'steerMessage', text: raw });
        return;
      }
      opts.vscode.postMessage({ type: 'stopGeneration' });
      return;
    }
    if (!raw && opts.getAttachedImages().length === 0) return;
    const text = raw || 'Describe or analyze the attached image(s).';
    const files = opts.getWorkspaceFiles();
    const atPaths = Array.from(
      new Set([...text.matchAll(/(?:^|\s)@([^\s@]+)/g)].map((m) => files.find((f) => f.toLowerCase() === m[1].toLowerCase())).filter((x): x is string => Boolean(x)))
    );
    if (atPaths.length) opts.vscode.postMessage({ type: 'attachRelativePaths', paths: atPaths });
    opts.refs.promptInput.value = '';
    opts.autoResize();
    submitText(text);
  };

  return { submitText, sendPrompt };
}
