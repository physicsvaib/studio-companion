import { ChatMessage, TokenUsage, ToolCall, getMessageTextContent } from './types';

export interface OllamaStreamChunk {
  error?: string;
  message?: {
    content?: string;
    thinking?: string;
    tool_calls?: Array<{ function?: { name?: string; arguments?: Record<string, unknown> } }>;
  };
  done?: boolean;
  prompt_eval_count?: number;
  eval_count?: number;
  eval_duration?: number;
}

export function toOllamaMessages(messages: ChatMessage[]): Array<Record<string, unknown>> {
  return messages.map((m) => {
    const out: Record<string, unknown> = { role: m.role };
    if (Array.isArray(m.content)) {
      const texts: string[] = [];
      const images: string[] = [];
      for (const p of m.content) {
        if (p.type === 'text') texts.push(p.text);
        else if (p.type === 'image_url' && p.image_url?.url) {
          images.push(p.image_url.url.replace(/^data:[^;]+;base64,/, ''));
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

export function applyOllamaChunk(
  chunk: OllamaStreamChunk,
  toolCalls: ToolCall[],
  onToken: (delta: string) => void,
  onReasoning?: (delta: string) => void
): { contentDelta: string; usage?: TokenUsage; done: boolean } {
  if (chunk.error) throw new Error(`Ollama error: ${chunk.error}`);
  if (chunk.message?.thinking) onReasoning?.(chunk.message.thinking);
  let contentDelta = '';
  if (chunk.message?.content) {
    contentDelta = chunk.message.content;
    onToken(contentDelta);
  }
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
  if (!chunk.done) return { contentDelta, done: false };
  const p = chunk.prompt_eval_count || 0;
  const c = chunk.eval_count || 0;
  const tps = chunk.eval_duration && chunk.eval_duration > 0 && c > 0
    ? Math.round((c / (chunk.eval_duration / 1e9)) * 10) / 10
    : undefined;
  return { contentDelta, usage: { prompt_tokens: p, completion_tokens: c, total_tokens: p + c, tokensPerSec: tps }, done: true };
}
