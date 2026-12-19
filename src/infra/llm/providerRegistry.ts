import { ChatMessage, TokenUsage, ToolCall, ToolDefinition } from './types';
import { ReasoningControlMode, ReasoningEffort } from '../../core/config/contextConfigTypes';
import { LocalProvider } from './providerDetect';
import { completeOllamaOnce, streamOllamaChat } from './ollamaChat';
import { requestInlineCompletion } from './fimClient';
import { openAiCompatibleAdapter } from './providerAdapter';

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

const adapters: LlmProviderAdapter[] = [ollamaAdapter, openAiCompatibleAdapter];

export function registerProviderAdapter(adapter: LlmProviderAdapter): void {
  adapters.unshift(adapter);
}

export function resolveProviderAdapter(ctx: ProviderCallContext): LlmProviderAdapter {
  return adapters.find((a) => a.supports(ctx)) ?? openAiCompatibleAdapter;
}
