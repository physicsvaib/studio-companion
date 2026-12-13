export interface StreamBatcher {
  pushReasoning(delta: string): void;
  pushToken(delta: string): void;
  pushToolOutput(callId: string, chunk: string): void;
  flush(): void;
  dispose(): void;
}

export function createStreamBatcher(
  post: (msg: unknown) => void,
  intervalMs = 16,
  maxChars = 64
): StreamBatcher {
  let reasoningBuf = '';
  let tokenBuf = '';
  const toolBufs = new Map<string, string>();
  let timer: ReturnType<typeof setTimeout> | null = null;

  const flush = () => {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    if (reasoningBuf) {
      const delta = reasoningBuf;
      reasoningBuf = '';
      post({ type: 'reasoningToken', delta });
    }
    if (tokenBuf) {
      const delta = tokenBuf;
      tokenBuf = '';
      post({ type: 'streamToken', delta });
    }
    if (toolBufs.size > 0) {
      for (const [callId, chunk] of toolBufs.entries()) {
        if (chunk) post({ type: 'toolOutput', callId, chunk });
      }
      toolBufs.clear();
    }
  };

  const bufferedSize = () => {
    let n = reasoningBuf.length + tokenBuf.length;
    for (const v of toolBufs.values()) n += v.length;
    return n;
  };

  const schedule = () => {
    if (bufferedSize() >= maxChars) {
      flush();
      return;
    }
    if (!timer) timer = setTimeout(flush, intervalMs);
  };

  return {
    pushReasoning(delta: string) {
      if (!delta) return;
      if (tokenBuf) flush();
      reasoningBuf += delta;
      schedule();
    },
    pushToken(delta: string) {
      if (!delta) return;
      if (reasoningBuf) flush();
      tokenBuf += delta;
      schedule();
    },
    pushToolOutput(callId: string, chunk: string) {
      if (!chunk) return;
      const next = (toolBufs.get(callId) || '') + chunk;
      toolBufs.set(callId, next.length > 6000 ? next.slice(-6000) : next);
      schedule();
    },
    flush,
    dispose: flush,
  };
}
