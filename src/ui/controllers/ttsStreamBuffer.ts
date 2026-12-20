export interface TtsStreamBuffer {
  push(delta: string): void;
  flush(): void;
}

const MIN_SENTENCE_CHARS = 24;

export function createTtsStreamBuffer(enabled: boolean, onSentence: (text: string) => void): TtsStreamBuffer {
  let buf = '';
  let inFence = false;

  const drain = (force: boolean) => {
    if (!enabled) { buf = ''; return; }
    while (buf.length > 0) {
      if (buf.includes('```')) {
        const parts = buf.split('```');
        buf = '';
        for (let i = 0; i < parts.length; i++) {
          if (!inFence && parts[i].trim()) onSentence(parts[i].trim());
          if (i < parts.length - 1) inFence = !inFence;
        }
        return;
      }
      if (inFence) return;
      const m = buf.match(/^([\s\S]*?[.!?])(\s+|\n+)/);
      const nl = buf.match(/^([\s\S]*?)\n+/);
      const pick = m && m[1].trim().length >= MIN_SENTENCE_CHARS ? m : (nl && nl[1].trim().length >= MIN_SENTENCE_CHARS ? nl : null);
      if (pick) {
        const sentence = pick[1].trim();
        buf = buf.slice(pick[0].length);
        if (sentence) onSentence(sentence);
        continue;
      }
      if (force) {
        const tail = buf.trim();
        buf = '';
        if (tail) onSentence(tail);
      }
      return;
    }
  };

  return {
    push(delta: string) { if (!enabled || !delta) return; buf += delta; drain(false); },
    flush() { drain(true); },
  };
}
