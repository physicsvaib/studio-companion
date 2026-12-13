import { ChatMessage, TokenUsage, ToolCall, ToolDefinition, getMessageTextContent } from './types';
import { ReasoningControlMode, ReasoningEffort } from '../../core/config/contextConfigTypes';
import { SafeFetchFn } from './providerDetect';

function toOllamaMessages(messages: ChatMessage[]): Array<Record<string, unknown>> {
  return messages.map((m) => {
    const out: Record<string, unknown> = { role: m.role };
    if (Array.isArray(m.content)) {
      const texts: string[] = [];
      const images: string[] = [];
      for (const p of m.content) {
        if (p.type === 'text') texts.push(p.text);
        else if (p.type === 'image_url' && p.image_url?.url) {
          const b64 = p.image_url.url.replace(/^data:[^;]+;base64,/, '');
          images.push(b64);
        }
      }
      out.content = texts.join('\n');
      if (images.length > 0) out.images = images;
    } else {
      out.content = getMessageTextContent(m.content);
    }
    if (m.tool_calls?.length) {
      out.tool_calls = m.tool_calls.map((tc) => {
        let args: unknown = {};
        try { args = JSON.parse(tc.function.arguments || '{}'); } catch { args = {}; }
        return { type: 'function', function: { name: tc.function.name, arguments: args } };
      });
    }
    return out;
  });
}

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

  const body: Record<string, unknown> = {
    model: opts.model,
    messages: toOllamaMessages(opts.messages),
    stream: true,
    options,
  };
  if (opts.tools.length > 0) body.tools = opts.tools;
  if (opts.reasoningEffort && opts.reasoningControl !== 'off') {
    body.think = opts.reasoningEffort !== 'none';
  }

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
      const t = setTimeout(() => { void reader.cancel().catch(() => {}); reject(new Error(`Ollama stream idle timeout (${timeoutSec}s)`)); }, idleTimeoutMs);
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
        const chunk = JSON.parse(line) as {
          error?: string;
          message?: { content?: string; thinking?: string; tool_calls?: Array<{ function?: { name?: string; arguments?: Record<string, unknown> } }> };
          done?: boolean;
          prompt_eval_count?: number;
          eval_count?: number;
          eval_duration?: number;
        };
        if (chunk.error) throw new Error(`Ollama error: ${chunk.error}`);
        if (chunk.message?.thinking) opts.onReasoning?.(chunk.message.thinking);
        if (chunk.message?.content) { fullContent += chunk.message.content; opts.onToken(chunk.message.content); }
        if (Array.isArray(chunk.message?.tool_calls)) {
          chunk.message.tool_calls.forEach((tc, idx) => {
            if (!tc.function?.name) return;
            toolCalls.push({
              id: `ollama_call_${Date.now()}_${toolCalls.length + idx}`,
              type: 'function',
              function: { name: tc.function.name, arguments: JSON.stringify(tc.function.arguments ?? {}) },
            });
          });
        }
        if (chunk.done) {
          const p = chunk.prompt_eval_count || 0;
          const c = chunk.eval_count || 0;
          const tps = chunk.eval_duration && chunk.eval_duration > 0 && c > 0
            ? Math.round((c / (chunk.eval_duration / 1e9)) * 10) / 10
            : undefined;
          usage = { prompt_tokens: p, completion_tokens: c, total_tokens: p + c, tokensPerSec: tps };
          streamDone = true; void reader.cancel().catch(() => {}); break;
        }
      } catch (err) {
        if (err instanceof Error && err.message.startsWith('Ollama error:')) throw err;
      }
    }
  }
  return { content: fullContent, toolCalls, usage };
}

export async function completeOllamaOnce(opts: {
  baseUrl: string;
  headers: Record<string, string>;
  safeFetch: SafeFetchFn;
  model: string;
  messages: ChatMessage[];
  signal?: AbortSignal;
  temperature: number;
  numCtx?: number | null;
}): Promise<string> {
  const options: Record<string, unknown> = { temperature: opts.temperature };
  if (typeof opts.numCtx === 'number' && opts.numCtx > 0) options.num_ctx = opts.numCtx;
  const res = await opts.safeFetch(`${opts.baseUrl}/api/chat`, {
    method: 'POST',
    headers: opts.headers,
    body: JSON.stringify({ model: opts.model, messages: toOllamaMessages(opts.messages), stream: false, think: false, options }),
    signal: opts.signal,
  }, `Ollama completion (${opts.model})`);
  if (!res.ok) throw new Error(`Ollama error (${res.status}): ${await res.text().catch(() => '')}`);
  const json = (await res.json()) as { message?: { content?: string } };
  return json.message?.content ?? '';
}
