import { ChatMessage, TokenUsage, ToolCall, ToolDefinition } from './types';
import { ReasoningControlMode, ReasoningEffort } from '../../core/config/contextConfigTypes';
import { LocalProvider, applyProviderReasoning } from './providerDetect';
import { completeOllamaOnce, streamOllamaChat } from './ollamaChat';
import { readSseChatStream } from './sseStreamParser';
import { requestInlineCompletion } from './fimClient';
import { logInfo, logWarn } from '../../core/logging/logger';
import { withSpan } from '../../core/logging/tracer';

export interface ProviderCallContext {
  baseUrl: string;
  headers: Record<string, string>;
  safeFetch: (url: string, init: RequestInit, action: string) => Promise<Response>;
  provider: LocalProvider;
  ollamaUseNativeChat: boolean;
  numCtx: number | null;
  streamIdleTimeoutMs: number;
}

export interface LlmProviderAdapter {
  id: string;
  supports(ctx: ProviderCallContext): boolean;
  completeOnce(ctx: ProviderCallContext, model: string, messages: ChatMessage[], signal?: AbortSignal, temperature?: number): Promise<string>;
  completeInline(ctx: ProviderCallContext, model: string, prefix: string, suffix: string, maxTokens: number, languageId: string, signal?: AbortSignal): Promise<string>;
  streamChat(ctx: ProviderCallContext, opts: {
    model: string; messages: ChatMessage[]; tools: ToolDefinition[]; signal: AbortSignal;
    onToken: (d: string) => void; onReasoning?: (d: string) => void;
    temperature: number; maxTokens?: number; reasoningEffort?: ReasoningEffort; reasoningControl?: ReasoningControlMode;
  }): Promise<{ content: string; toolCalls: ToolCall[]; usage?: TokenUsage }>;
}

const ollamaAdapter: LlmProviderAdapter = {
  id: 'ollama',
  supports: (ctx) => ctx.provider === 'ollama' && ctx.ollamaUseNativeChat,
  completeOnce: (ctx, model, messages, signal, temperature = 0.1) =>
    completeOllamaOnce({ baseUrl: ctx.baseUrl, headers: ctx.headers, safeFetch: ctx.safeFetch, model, messages, signal, temperature, numCtx: ctx.numCtx }),
  completeInline: (ctx, model, prefix, suffix, maxTokens, languageId, signal) =>
    requestInlineCompletion({ baseUrl: ctx.baseUrl, headers: ctx.headers, safeFetch: ctx.safeFetch, provider: ctx.provider, model, prefix, suffix, maxTokens, languageId, signal }),
  streamChat: (ctx, opts) => streamOllamaChat({
    baseUrl: ctx.baseUrl, headers: ctx.headers, safeFetch: ctx.safeFetch, model: opts.model, messages: opts.messages,
    tools: opts.tools, signal: opts.signal, temperature: opts.temperature, maxTokens: opts.maxTokens, numCtx: ctx.numCtx,
    reasoningEffort: opts.reasoningEffort, reasoningControl: opts.reasoningControl, idleTimeoutMs: ctx.streamIdleTimeoutMs,
    onToken: opts.onToken, onReasoning: opts.onReasoning,
  }),
};

const openAiCompatibleAdapter: LlmProviderAdapter = {
  id: 'openai-compatible',
  supports: () => true,
  completeOnce(ctx, model, messages, signal, temperature = 0.1) {
    return withSpan('llm.completeOnce', { model, msgs: messages.length, provider: ctx.provider }, async (span) => {
      const t0 = Date.now();
      logInfo('LLM', `completeOnce(stream) start model=${model} msgs=${messages.length} provider=${ctx.provider}`);
      const body: Record<string, unknown> = { model, messages, temperature, stream: true };
      const effectiveMsgs = applyProviderReasoning(body, messages, ctx.provider, 'none', 'auto');
      let res = await ctx.safeFetch(`${ctx.baseUrl}/v1/chat/completions`, { method: 'POST', headers: ctx.headers, body: JSON.stringify({ ...body, messages: effectiveMsgs }), signal }, `Chat completion (${model})`);
      if (!res.ok && res.status === 400 && (body.reasoning_effort !== undefined || body.chat_template_kwargs !== undefined)) {
        const errTxt = await res.text().catch(() => '');
        if (/reasoning_effort|chat_template_kwargs|invalid_request_error/i.test(errTxt)) {
          logWarn('LLM', `completeOnce HTTP 400 reasoning fallback (${model}): ${errTxt.slice(0, 180)}`);
          const cleanBody = { ...body }; delete cleanBody.reasoning_effort; delete cleanBody.chat_template_kwargs;
          res = await ctx.safeFetch(`${ctx.baseUrl}/v1/chat/completions`, { method: 'POST', headers: ctx.headers, body: JSON.stringify({ ...cleanBody, messages: effectiveMsgs }), signal }, `Chat completion (${model})`);
        } else { throw new Error(`LLM error (400): ${errTxt}`); }
      }
      if (!res.ok || !res.body) throw new Error(`LLM error (${res.status}): ${await res.text().catch(() => '')}`);
      const streamed = await readSseChatStream(res.body, () => {}, undefined, ctx.streamIdleTimeoutMs);
      span.setAttribute('content_chars', streamed.content.length);
      logInfo('LLM', `completeOnce(stream) done model=${model} ms=${Date.now() - t0} chars=${streamed.content.length}`);
      return streamed.content;
    });
  },
  completeInline: (ctx, model, prefix, suffix, maxTokens, languageId, signal) =>
    requestInlineCompletion({ baseUrl: ctx.baseUrl, headers: ctx.headers, safeFetch: ctx.safeFetch, provider: ctx.provider, model, prefix, suffix, maxTokens, languageId, signal }),
  streamChat(ctx, opts) {
    return withSpan('llm.streamChat', { model: opts.model, msgs: opts.messages.length, tools: opts.tools.length, effort: opts.reasoningEffort ?? 'default', provider: ctx.provider }, async (span) => {
      const t0 = Date.now();
      logInfo('LLM', `streamChat start model=${opts.model} msgs=${opts.messages.length} tools=${opts.tools.length} effort=${opts.reasoningEffort ?? 'default'} provider=${ctx.provider}`);
      const body: Record<string, unknown> = { model: opts.model, messages: opts.messages, temperature: opts.temperature, stream: true, stream_options: { include_usage: true } };
      if (typeof opts.maxTokens === 'number' && opts.maxTokens > 0) body.max_tokens = opts.maxTokens;
      if (opts.tools.length > 0) { body.tools = opts.tools; body.tool_choice = 'auto'; }
      const effectiveMsgs = applyProviderReasoning(body, opts.messages, ctx.provider, opts.reasoningEffort, opts.reasoningControl);
      const attemptStream = async (msgs: ChatMessage[]) => {
        let emitted = false;
        let res = await ctx.safeFetch(`${ctx.baseUrl}/v1/chat/completions`, { method: 'POST', headers: ctx.headers, body: JSON.stringify({ ...body, messages: msgs }), signal: opts.signal }, `Stream chat (${opts.model})`);
        if (!res.ok && res.status === 400 && (body.reasoning_effort !== undefined || body.chat_template_kwargs !== undefined)) {
          const errTxt = await res.text().catch(() => '');
          if (/reasoning_effort|chat_template_kwargs|invalid_request_error/i.test(errTxt)) {
            logWarn('LLM', `streamChat HTTP 400 reasoning fallback (${opts.model}): ${errTxt.slice(0, 180)}`);
            const cleanBody = { ...body }; delete cleanBody.reasoning_effort; delete cleanBody.chat_template_kwargs;
            res = await ctx.safeFetch(`${ctx.baseUrl}/v1/chat/completions`, { method: 'POST', headers: ctx.headers, body: JSON.stringify({ ...cleanBody, messages: msgs }), signal: opts.signal }, `Stream chat (${opts.model})`);
          } else { throw new Error(`LLM chat error (400): ${errTxt}`); }
        }
        if (!res.ok || !res.body) throw new Error(`LLM chat error (${res.status}): ${await res.text().catch(() => '')}`);
        const out = await readSseChatStream(res.body, (d) => { emitted = true; opts.onToken(d); }, (d) => { emitted = true; opts.onReasoning?.(d); }, ctx.streamIdleTimeoutMs)
          .catch((e) => { (e as Error & { _emitted?: boolean })._emitted = emitted; throw e; });
        span.setAttribute('content_chars', out.content.length);
        span.setAttribute('tool_calls', out.toolCalls.length);
        if (out.usage?.completion_tokens) span.setAttribute('completion_tokens', out.usage.completion_tokens);
        if (out.usage?.tokensPerSec) span.setAttribute('tokens_per_sec', out.usage.tokensPerSec);
        logInfo('LLM', `streamChat done model=${opts.model} ms=${Date.now() - t0} contentChars=${out.content.length} toolCalls=${out.toolCalls.length} tok=${out.usage?.completion_tokens ?? 0} tps=${out.usage?.tokensPerSec ?? 'n/a'}`);
        return out;
      };
      try { return await attemptStream(effectiveMsgs); }
      catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        const emitted = Boolean((err as { _emitted?: boolean })?._emitted);
        if (!emitted && !opts.signal.aborted && /ECONNRESET|socket hang up|terminated|fetch failed|stream idle timeout/i.test(msg)) {
          logWarn('LLM', `Retrying streamChat after zero-token failure: ${msg}`);
          span.addEvent('retry_zero_token', { error: msg.slice(0, 160) });
          await new Promise((r) => setTimeout(r, 400));
          return await attemptStream(effectiveMsgs.length > 8 ? [effectiveMsgs[0], ...effectiveMsgs.slice(-7)] : effectiveMsgs);
        }
        throw err;
      }
    });
  },
};

const adapters: LlmProviderAdapter[] = [ollamaAdapter, openAiCompatibleAdapter];

export function registerProviderAdapter(adapter: LlmProviderAdapter): void {
  adapters.unshift(adapter);
}

export function resolveProviderAdapter(ctx: ProviderCallContext): LlmProviderAdapter {
  return adapters.find((a) => a.supports(ctx)) ?? openAiCompatibleAdapter;
}
