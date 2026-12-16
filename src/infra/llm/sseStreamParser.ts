import { TokenUsage, ToolCall } from './types';
import { logInfo, logWarn } from '../../core/logging/logger';

export async function readSseChatStream(
  body: ReadableStream<Uint8Array>,
  onToken: (delta: string) => void,
  onReasoning?: (delta: string) => void,
  idleTimeoutMs = 180000
): Promise<{ content: string; toolCalls: ToolCall[]; usage?: TokenUsage }> {
  const reader = body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let fullContent = '';
  let reasoningChars = 0;
  let finishReason = '';
  let usage: TokenUsage | undefined;
  const toolCallMap = new Map<number, ToolCall>();
  let inThinkTag = false;
  let tagCarry = '';
  const startedAt = Date.now();
  let streamedChunks = 0;
  let firstByteAt = 0;

  const summary = () => {
    const tcs = Array.from(toolCallMap.values()).map((t) => t.function.name || 'unnamed').join(',');
    return `chunks=${streamedChunks} contentChars=${fullContent.length} reasoningChars=${reasoningChars} toolCalls=[${tcs}] finish=${finishReason || 'none'} ms=${Date.now() - startedAt}`;
  };

  const emitContentChunk = (chunk: string) => {
    let text = tagCarry + chunk;
    tagCarry = '';
    while (text.length > 0) {
      if (!inThinkTag) {
        const openIdx = text.indexOf('<think>');
        if (openIdx === -1) {
          const partialIdx = text.lastIndexOf('<');
          if (partialIdx !== -1 && '<think>'.startsWith(text.slice(partialIdx))) {
            const safe = text.slice(0, partialIdx);
            if (safe) { fullContent += safe; onToken(safe); }
            tagCarry = text.slice(partialIdx);
            break;
          }
          fullContent += text; onToken(text); break;
        }
        const before = text.slice(0, openIdx);
        if (before) { fullContent += before; onToken(before); }
        inThinkTag = true;
        text = text.slice(openIdx + 7);
      } else {
        const closeIdx = text.indexOf('</think>');
        if (closeIdx === -1) {
          const partialIdx = text.lastIndexOf('<');
          if (partialIdx !== -1 && '</think>'.startsWith(text.slice(partialIdx))) {
            const safe = text.slice(0, partialIdx);
            if (safe) { reasoningChars += safe.length; onReasoning?.(safe); }
            tagCarry = text.slice(partialIdx);
            break;
          }
          reasoningChars += text.length; onReasoning?.(text); break;
        }
        const thought = text.slice(0, closeIdx);
        if (thought) { reasoningChars += thought.length; onReasoning?.(thought); }
        inThinkTag = false;
        text = text.slice(closeIdx + 8);
      }
    }
  };

  const timeoutSec = Math.round(idleTimeoutMs / 1000);
  const readWithWatchdog = (): Promise<ReadableStreamReadResult<Uint8Array>> =>
    new Promise((resolve, reject) => {
      const t = setTimeout(() => { logWarn('LLM:SSE', `Idle timeout (${timeoutSec}s) ${summary()} firstByte=${firstByteAt ? `${firstByteAt - startedAt}ms` : 'never'}`); void reader.cancel().catch(() => {}); reject(new Error(`LM Studio stream idle timeout (${timeoutSec}s)`)); }, idleTimeoutMs);
      reader.read().then((r) => { clearTimeout(t); resolve(r); }, (e) => { clearTimeout(t); reject(e); });
    });

  let streamDone = false;
  while (!streamDone) {
    const { done, value } = await readWithWatchdog();
    if (done) { logInfo('LLM:SSE', `Stream EOF ${summary()}`); break; }
    if (!firstByteAt) { firstByteAt = Date.now(); logInfo('LLM:SSE', `First byte in ${firstByteAt - startedAt}ms`); }
    buffer += decoder.decode(value, { stream: true });
    if (buffer.length > 2 * 1024 * 1024) throw new Error('LM Studio SSE buffer exceeded 2MB without newline.');
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line || !line.startsWith('data:')) continue;
      const payload = line.slice(5).trim();
      if (payload === '[DONE]') { logInfo('LLM:SSE', `Received [DONE] ${summary()}`); streamDone = true; void reader.cancel().catch(() => {}); break; }
      try {
        const parsed = JSON.parse(payload) as {
          error?: { message?: string } | string;
          usage?: TokenUsage;
          choices?: Array<{
            finish_reason?: string | null;
            delta?: {
              content?: string;
              reasoning_content?: string;
              reasoning?: string;
              tool_calls?: Array<{ index: number; id?: string; function?: { name?: string; arguments?: string } }>;
            };
          }>;
        };
        if (parsed.error) {
          const errMsg = typeof parsed.error === 'string' ? parsed.error : parsed.error.message || JSON.stringify(parsed.error);
          throw new Error(`LM Studio stream error: ${errMsg}`);
        }
        if (parsed.usage) usage = parsed.usage;
        const choice = parsed.choices?.[0];
        if (choice?.finish_reason) finishReason = choice.finish_reason;
        const delta = choice?.delta;
        if (!delta) continue;
        const reasoningDelta = delta.reasoning_content || delta.reasoning;
        if (reasoningDelta || delta.content || delta.tool_calls) streamedChunks++;
        if (reasoningDelta) { reasoningChars += reasoningDelta.length; onReasoning?.(reasoningDelta); }
        if (delta.content) emitContentChunk(delta.content);
        if (delta.tool_calls) {
          for (const tcDelta of delta.tool_calls) {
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
      } catch (err) {
        if (err instanceof Error && err.message.startsWith('LM Studio stream error:')) throw err;
        logWarn('LMStudioClient:SSE', `Malformed SSE chunk: ${payload.slice(0, 160)}`, err);
      }
    }
  }

  if (tagCarry) {
    if (inThinkTag) { reasoningChars += tagCarry.length; onReasoning?.(tagCarry); }
    else { fullContent += tagCarry; onToken(tagCarry); }
  }

  const elapsedSec = Math.max(0.1, (Date.now() - startedAt) / 1000);
  const genTokens = usage?.completion_tokens || streamedChunks;
  const tokensPerSec = genTokens > 0 ? Math.round((genTokens / elapsedSec) * 10) / 10 : undefined;
  if (usage && tokensPerSec) usage = { ...usage, tokensPerSec };
  else if (!usage && tokensPerSec) usage = { prompt_tokens: 0, completion_tokens: streamedChunks, total_tokens: streamedChunks, tokensPerSec };

  return {
    content: fullContent,
    toolCalls: Array.from(toolCallMap.entries()).sort(([a], [b]) => a - b).map(([, tc]) => tc),
    usage,
  };
}
