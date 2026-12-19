import { ToolCall } from './types';

export interface SseToolCallDelta {
  index: number;
  id?: string;
  function?: { name?: string; arguments?: string };
}

export function mergeToolCallDeltas(toolCallMap: Map<number, ToolCall>, deltas?: SseToolCallDelta[]): void {
  if (!deltas) return;
  for (const tcDelta of deltas) {
    const existing = toolCallMap.get(tcDelta.index) ?? {
      id: tcDelta.id || `call_${tcDelta.index}`,
      type: 'function' as const,
      function: { name: '', arguments: '' },
    };
    if (tcDelta.id) existing.id = tcDelta.id;
    if (tcDelta.function?.name) existing.function.name += tcDelta.function.name;
    if (tcDelta.function?.arguments) existing.function.arguments += tcDelta.function.arguments;
    toolCallMap.set(tcDelta.index, existing);
  }
}

export interface ThinkSplitter {
  push(chunk: string): void;
  flush(): void;
  getContent(): string;
  getReasoningChars(): number;
  addReasoningChars(n: number): void;
}

export function createThinkTagSplitter(
  onToken: (delta: string) => void,
  onReasoning?: (delta: string) => void
): ThinkSplitter {
  let fullContent = '';
  let reasoningChars = 0;
  let inThinkTag = false;
  let tagCarry = '';

  const emitContent = (text: string) => { if (text) { fullContent += text; onToken(text); } };
  const emitThought = (text: string) => { if (text) { reasoningChars += text.length; onReasoning?.(text); } };

  const push = (chunk: string) => {
    let text = tagCarry + chunk;
    tagCarry = '';
    while (text.length > 0) {
      if (!inThinkTag) {
        const openIdx = text.indexOf('<think>');
        if (openIdx === -1) {
          const partialIdx = text.lastIndexOf('<');
          if (partialIdx !== -1 && '<think>'.startsWith(text.slice(partialIdx))) {
            emitContent(text.slice(0, partialIdx));
            tagCarry = text.slice(partialIdx);
            break;
          }
          emitContent(text);
          break;
        }
        emitContent(text.slice(0, openIdx));
        inThinkTag = true;
        text = text.slice(openIdx + 7);
        continue;
      }
      const closeIdx = text.indexOf('</think>');
      if (closeIdx === -1) {
        const partialIdx = text.lastIndexOf('<');
        if (partialIdx !== -1 && '</think>'.startsWith(text.slice(partialIdx))) {
          emitThought(text.slice(0, partialIdx));
          tagCarry = text.slice(partialIdx);
          break;
        }
        emitThought(text);
        break;
      }
      emitThought(text.slice(0, closeIdx));
      inThinkTag = false;
      text = text.slice(closeIdx + 8);
    }
  };

  const flush = () => {
    if (!tagCarry) return;
    if (inThinkTag) emitThought(tagCarry);
    else emitContent(tagCarry);
    tagCarry = '';
  };

  return { push, flush, getContent: () => fullContent, getReasoningChars: () => reasoningChars, addReasoningChars: (n: number) => { reasoningChars += n; } };
}
