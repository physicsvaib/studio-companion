import { TokenUsage, ToolCall } from './types';
import { logInfo, logWarn } from '../../core/logging/logger';
import { SseToolCallDelta, createThinkTagSplitter, mergeToolCallDeltas } from './sseThinkSplitter';

interface SsePayload {
  error?: { message?: string } | string;
  usage?: TokenUsage;
  choices?: Array<{
    finish_reason?: string | null;
    delta?: { content?: string; reasoning_content?: string; reasoning?: string; tool_calls?: SseToolCallDelta[] };
  }>;
}

export async function readSseChatStream(
  body: ReadableStream<Uint8Array>,
  onToken: (delta: string) => void,
  onReasoning?: (delta: string) => void,
  idleTimeoutMs = 180000
): Promise<{ content: string; toolCalls: ToolCall[]; usage?: TokenUsage }> {
  const reader = body.getReader();
  const decoder = new TextDecoder('utf-8');
  const splitter = createThinkTagSplitter(onToken, onReasoning);
  let buffer = '';
  let finishReason = '';
  let usage: TokenUsage | undefined;
  const toolCallMap = new Map<number, ToolCall>();
  const startedAt = Date.now();
  let streamedChunks = 0;
  let firstByteAt = 0;

  const summary = () => {
    const tcs = Array.from(toolCallMap.values()).map((t) => t.function.name || 'unnamed').join(',');
    return `chunks=${streamedChunks} contentChars=${splitter.getContent().length} reasoningChars=${splitter.getReasoningChars()} toolCalls=[${tcs}] finish=${finishReason || 'none'} ms=${Date.now() - startedAt}`;
  };

  const timeoutSec = Math.round(idleTimeoutMs / 1000);
  const readWithWatchdog = (): Promise<ReadableStreamReadResult<Uint8Array>> =>
    new Promise((resolve, reject) => {
      const t = setTimeout(() => { logWarn('LLM:SSE', `Idle timeout (${timeoutSec}s) ${summary()} firstByte=${firstByteAt ? `${firstByteAt - startedAt}ms` : 'never'}`); void reader.cancel().catch(() => undefined); reject(new Error(`LM Studio stream idle timeout (${timeoutSec}s)`)); }, idleTimeoutMs);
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
      if (payload === '[DONE]') { logInfo('LLM:SSE', `Received [DONE] ${summary()}`); streamDone = true; void reader.cancel().catch(() => undefined); break; }
      try {
        const parsed = JSON.parse(payload) as SsePayload;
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
        if (reasoningDelta) { splitter.addReasoningChars(reasoningDelta.length); onReasoning?.(reasoningDelta); }
        if (delta.content) splitter.push(delta.content);
        mergeToolCallDeltas(toolCallMap, delta.tool_calls);
      } catch (err) {
        if (err instanceof Error && err.message.startsWith('LM Studio stream error:')) throw err;
        logWarn('LMStudioClient:SSE', `Malformed SSE chunk: ${payload.slice(0, 160)}`, err);
      }
    }
  }

  splitter.flush();
  const elapsedSec = Math.max(0.1, (Date.now() - startedAt) / 1000);
  const genTokens = usage?.completion_tokens || streamedChunks;
  const tokensPerSec = genTokens > 0 ? Math.round((genTokens / elapsedSec) * 10) / 10 : undefined;
  if (usage && tokensPerSec) usage = { ...usage, tokensPerSec };
  else if (!usage && tokensPerSec) usage = { prompt_tokens: 0, completion_tokens: streamedChunks, total_tokens: streamedChunks, tokensPerSec };

  return { content: splitter.getContent(), toolCalls: Array.from(toolCallMap.entries()).sort(([a], [b]) => a - b).map(([, tc]) => tc), usage };
}
