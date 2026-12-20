import { ChatMessage, TokenUsage, ToolCall, ToolDefinition } from './types';
import { ReasoningControlMode, ReasoningEffort } from '../../core/config/contextConfigTypes';
import { SafeFetchFn } from './providerDetect';
import { OllamaStreamChunk, applyOllamaChunk, toOllamaMessages } from './ollamaMessages';

export async function streamOllamaChat(opts: {
  baseUrl: string;
  headers: Record<string, string>;
  safeFetch: SafeFetchFn;
  model: string;
  messages: ChatMessage[];
  tools: ToolDefinition[];
  signal: AbortSignal;
  temperature: number;
  maxTokens?: number;
  numCtx?: number | null;
  reasoningEffort?: ReasoningEffort;
  reasoningControl?: ReasoningControlMode;
  idleTimeoutMs?: number;
  onToken: (delta: string) => void;
  onReasoning?: (delta: string) => void;
}): Promise<{ content: string; toolCalls: ToolCall[]; usage?: TokenUsage }> {
  const options: Record<string, unknown> = { temperature: opts.temperature };
  if (typeof opts.maxTokens === 'number' && opts.maxTokens > 0) options.num_predict = opts.maxTokens;
  if (typeof opts.numCtx === 'number' && opts.numCtx > 0) options.num_ctx = opts.numCtx;
  const body: Record<string, unknown> = { model: opts.model, messages: toOllamaMessages(opts.messages), stream: true, options };
  if (opts.tools.length > 0) body.tools = opts.tools;
  if (opts.reasoningEffort && opts.reasoningControl !== 'off') body.think = opts.reasoningEffort !== 'none';

  const res = await opts.safeFetch(`${opts.baseUrl}/api/chat`, {
    method: 'POST', headers: opts.headers, body: JSON.stringify(body), signal: opts.signal,
  }, `Ollama chat (${opts.model})`);
  if (!res.ok || !res.body) throw new Error(`Ollama chat error (${res.status}): ${await res.text().catch(() => '')}`);

  const reader = res.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let fullContent = '';
  const toolCalls: ToolCall[] = [];
  let usage: TokenUsage | undefined;
  const idleTimeoutMs = opts.idleTimeoutMs ?? 180000;
  const timeoutSec = Math.round(idleTimeoutMs / 1000);

  const readWithWatchdog = (): Promise<ReadableStreamReadResult<Uint8Array>> =>
    new Promise((resolve, reject) => {
      const t = setTimeout(() => { void reader.cancel().catch(() => undefined); reject(new Error(`Ollama stream idle timeout (${timeoutSec}s)`)); }, idleTimeoutMs);
      reader.read().then((r) => { clearTimeout(t); resolve(r); }, (e) => { clearTimeout(t); reject(e); });
    });

  let streamDone = false;
  while (!streamDone) {
    const { done, value } = await readWithWatchdog();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';
    for (const raw of lines) {
      const line = raw.trim();
      if (!line) continue;
      try {
        const resChunk = applyOllamaChunk(JSON.parse(line) as OllamaStreamChunk, toolCalls, opts.onToken, opts.onReasoning);
        fullContent += resChunk.contentDelta;
        if (resChunk.usage) usage = resChunk.usage;
        if (resChunk.done) { streamDone = true; void reader.cancel().catch(() => undefined); break; }
      } catch (err) {
        if (err instanceof Error && err.message.startsWith('Ollama error:')) throw err;
      }
    }
  }
  return { content: fullContent, toolCalls, usage };
}

export async function completeOllamaOnce(opts: {
  baseUrl: string; headers: Record<string, string>; safeFetch: SafeFetchFn; model: string;
  messages: ChatMessage[]; signal?: AbortSignal; temperature: number; numCtx?: number | null;
}): Promise<string> {
  const options: Record<string, unknown> = { temperature: opts.temperature };
  if (typeof opts.numCtx === 'number' && opts.numCtx > 0) options.num_ctx = opts.numCtx;
  const res = await opts.safeFetch(`${opts.baseUrl}/api/chat`, {
    method: 'POST', headers: opts.headers, signal: opts.signal,
    body: JSON.stringify({ model: opts.model, messages: toOllamaMessages(opts.messages), stream: true, think: false, options }),
  }, `Ollama completion (${opts.model})`);
  if (!res.ok || !res.body) throw new Error(`Ollama error (${res.status}): ${await res.text().catch(() => '')}`);
  const reader = res.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '', out = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n'); buffer = lines.pop() ?? '';
    for (const raw of lines) {
      const line = raw.trim(); if (!line) continue;
      const chunk = JSON.parse(line) as { message?: { content?: string }; error?: string };
      if (chunk.error) throw new Error(`Ollama error: ${chunk.error}`);
      if (chunk.message?.content) out += chunk.message.content;
    }
  }
  return out;
}
