import { DEFAULT_PLACEHOLDER, STEERING_PLACEHOLDER } from './types';
import type { WebviewUiRefs } from './webviewHandlers';

const SEND_ICON = '<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M1.5 1.5l13 6.5-13 6.5 2-5.5 6-1-6-1-2-5.5z"/></svg>';
const STOP_ICON = '<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><rect x="3.5" y="3.5" width="9" height="9" rx="1.5"/></svg>';

export function setGeneratingUiState(refs: WebviewUiRefs, generating: boolean): void {
  refs.sendBtn.innerHTML = generating ? STOP_ICON : SEND_ICON;
  refs.sendBtn.title = generating ? 'Stop generation' : 'Send message';
  refs.promptInput.placeholder = generating ? STEERING_PLACEHOLDER : DEFAULT_PLACEHOLDER;
  if (generating) {
    refs.liveStatusText.textContent = 'Connecting to LM Studio...';
    return;
  }
  refs.expressProgressBar.classList.add('hidden');
}

export function createThinkCardController(chatLog: HTMLElement) {
  let card: HTMLDetailsElement | null = null;
  let body: HTMLDivElement | null = null;
  let pending = '';

  const flush = () => {
    if (!pending || !body) return;
    body.appendChild(document.createTextNode(pending));
    pending = '';
  };

  return {
    append: (delta: string) => {
      if (!card) {
        card = document.createElement('details');
        card.className = 'think-card';
        card.innerHTML = '<summary>Thought process (click to expand)</summary><div class="think-body"></div>';
        body = card.querySelector('.think-body') as HTMLDivElement | null;
        chatLog.appendChild(card);
      }
      pending += delta;
    },
    flush,
    close: (clearRef: boolean) => {
      flush();
      if (card) card.open = false;
      if (clearRef) { card = null; body = null; }
    },
    reset: () => { card = null; body = null; pending = ''; },
  };
}

export function createStreamMetrics() {
  let firstTokenAt = 0;
  let lastTokenAt = 0;
  let streamChunks = 0;
  let streamChars = 0;
  return {
    recordToken: (delta: string) => {
      const now = Date.now();
      if (!firstTokenAt) firstTokenAt = now;
      lastTokenAt = now;
      streamChunks++;
      streamChars += delta.length;
    },
    reset: () => { firstTokenAt = 0; lastTokenAt = 0; streamChunks = 0; streamChars = 0; },
    snapshot: () => ({ firstTokenAt, lastTokenAt, streamChunks, streamChars }),
  };
}
