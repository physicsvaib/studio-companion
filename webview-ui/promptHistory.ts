export interface PromptHistoryController {
  push(text: string): void;
  seedFromMessages(items: Array<{ type?: string; text?: string }>): void;
  handleKeyDown(e: KeyboardEvent, input: HTMLTextAreaElement, applyText: (val: string) => void): boolean;
}

export function createPromptHistory(maxItems = 80): PromptHistoryController {
  const history: string[] = [];
  let cursor = -1;
  let draft = '';

  const push = (raw: string) => {
    const text = raw.trim();
    if (!text) return;
    if (history[history.length - 1] !== text) history.push(text);
    if (history.length > maxItems) history.shift();
    cursor = -1;
    draft = '';
  };

  const seedFromMessages = (items: Array<{ type?: string; text?: string }>) => {
    history.length = 0;
    for (const m of items) {
      if (m?.type === 'user' && typeof m.text === 'string') {
        const t = m.text.trim();
        if (t && history[history.length - 1] !== t) history.push(t);
      }
    }
    if (history.length > maxItems) history.splice(0, history.length - maxItems);
    cursor = -1;
    draft = '';
  };

  const isAtFirstLine = (input: HTMLTextAreaElement) => {
    const pos = input.selectionStart ?? 0;
    return !input.value.slice(0, pos).includes('\n');
  };

  const isAtLastLine = (input: HTMLTextAreaElement) => {
    const pos = input.selectionEnd ?? input.value.length;
    return !input.value.slice(pos).includes('\n');
  };

  const handleKeyDown = (
    e: KeyboardEvent,
    input: HTMLTextAreaElement,
    applyText: (val: string) => void
  ): boolean => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return false;
    if (e.key === 'ArrowUp' && history.length > 0 && isAtFirstLine(input)) {
      e.preventDefault();
      if (cursor === -1) {
        draft = input.value;
        cursor = history.length - 1;
      } else if (cursor > 0) {
        cursor--;
      }
      applyText(history[cursor]);
      return true;
    }
    if (e.key === 'ArrowDown' && cursor !== -1 && isAtLastLine(input)) {
      e.preventDefault();
      if (cursor < history.length - 1) {
        cursor++;
        applyText(history[cursor]);
      } else {
        cursor = -1;
        applyText(draft);
      }
      return true;
    }
    return false;
  };

  return { push, seedFromMessages, handleKeyDown };
}
