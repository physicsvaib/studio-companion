import { getRuntimeHost } from '../../core/host/runtimeHost';
import { ChatMessage, LMStudioModel, TokenUsage, ToolCall, ToolDefinition } from './types';
import { DEFAULT_STREAM_IDLE_TIMEOUT_SECONDS, LMStudioLoadDefaults, ReasoningControlMode, ReasoningEffort, resolveClampedInt } from '../../core/config/contextConfigTypes';
import { formatErrorDetails, logError } from '../../core/logging/logger';
import { fetchModelsList, postLoadModel, postUnloadModel } from './modelApi';
import { LocalProvider, getCachedProvider } from './providerDetect';
import { ProviderCallContext, resolveProviderAdapter } from './providerAdapter';

export { applyProviderReasoning as applyReasoningControl } from './providerDetect';

export class LMStudioClient {
  private highQueue: Array<() => void> = [];
  private lowQueue: Array<() => void> = [];
  private activeReq = false;

  public isBusy(): boolean {
    return this.activeReq || this.highQueue.length > 0;
  }

  private enqueue<T>(fn: () => Promise<T>, priority: 'high' | 'low' = 'high'): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const task = () => {
        this.activeReq = true;
        fn().then(resolve, reject).finally(() => {
          this.activeReq = false;
          const next = this.highQueue.shift() || this.lowQueue.shift();
          if (next) next();
        });
      };
      if (!this.activeReq) task();
      else if (priority === 'high') this.highQueue.push(task);
      else this.lowQueue.push(task);
    });
  }

  private getConfig() {
    const host = getRuntimeHost();
    const baseUrl = (host.getSetting<string>('baseUrl') || 'http://localhost:1234').replace(/\/+$/, '');
    const apiToken = (host.getSetting<string>('apiToken') || '').trim();
    const temperature = host.getSetting<number>('temperature') ?? 0.2;
    const provider = (host.getSetting<string>('provider') || 'auto') as LocalProvider;
    const ollamaUseNativeChat = host.getSetting<boolean>('ollamaUseNativeChat') ?? true;
    const numCtx = host.getSetting<number | null>('manualContextLimit') ?? host.getSetting<number>('defaultContextLimit') ?? null;
    const streamIdleTimeoutMs = resolveClampedInt(null, host.getSetting<number>('streamIdleTimeoutSeconds'), DEFAULT_STREAM_IDLE_TIMEOUT_SECONDS, 15, 1800) * 1000;
    return { baseUrl, apiToken, temperature, provider, ollamaUseNativeChat, numCtx, streamIdleTimeoutMs };
  }

  private async safeFetch(url: string, init: RequestInit, action: string): Promise<Response> {
    try {
      return await fetch(url, init);
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') throw err;
      const { message } = formatErrorDetails(err);
      const isDropped = /ECONNRESET|ECONNREFUSED|terminated|socket hang up|other side closed/i.test(message);
      const hint = isDropped
        ? ' — Local LLM server may have been closed or killed by the OS due to low memory (OOM). Lower context_length / defaultContextLimit or close unused apps.'
        : '';
      const wrapped = new Error(`${action} failed reaching ${url}: ${message}${hint}`);
      (wrapped as Error & { cause?: unknown }).cause = err;
      logError('LMStudioClient', `${action} network error`, wrapped);
      throw wrapped;
    }
  }

  private headers(): Record<string, string> {
    const { apiToken } = this.getConfig();
    const h: Record<string, string> = { 'Content-Type': 'application/json' };
    if (apiToken) h['Authorization'] = `Bearer ${apiToken}`;
    return h;
  }

  private buildCallContext(): ProviderCallContext {
    const { baseUrl, provider, ollamaUseNativeChat, numCtx, streamIdleTimeoutMs } = this.getConfig();
    return {
      baseUrl,
      headers: this.headers(),
      safeFetch: (u, i, a) => this.safeFetch(u, i, a),
      provider: getCachedProvider(baseUrl, provider),
      ollamaUseNativeChat,
      numCtx,
      streamIdleTimeoutMs,
    };
  }

  listModels(): Promise<LMStudioModel[]> {
    const { baseUrl, provider } = this.getConfig();
    return fetchModelsList(baseUrl, this.headers(), (u, i, a) => this.safeFetch(u, i, a), provider);
  }

  loadModel(modelId: string, contextLength?: number | null, loadDefaults?: Partial<LMStudioLoadDefaults>): Promise<void> {
    const { baseUrl, provider } = this.getConfig();
    return postLoadModel(baseUrl, this.headers(), (u, i, a) => this.safeFetch(u, i, a), modelId, contextLength, loadDefaults, provider);
  }

  unloadModel(instanceId: string): Promise<void> {
    const { baseUrl, provider } = this.getConfig();
    return postUnloadModel(baseUrl, this.headers(), (u, i, a) => this.safeFetch(u, i, a), instanceId, provider);
  }

  completeInline(model: string, prefix: string, suffix: string, maxTokens: number, languageId: string, signal?: AbortSignal): Promise<string> {
    return this.enqueue(async () => {
      const ctx = this.buildCallContext();
      return resolveProviderAdapter(ctx).completeInline(ctx, model, prefix, suffix, maxTokens, languageId, signal);
    }, 'low');
  }

  completeOnce(model: string, messages: ChatMessage[], signal?: AbortSignal, temperatureOverride = 0.1): Promise<string> {
    return this.enqueue(async () => {
      const ctx = this.buildCallContext();
      return resolveProviderAdapter(ctx).completeOnce(ctx, model, messages, signal, temperatureOverride);
    }, 'low');
  }

  streamChat(
    model: string, messages: ChatMessage[], tools: ToolDefinition[], signal: AbortSignal,
    onToken: (delta: string) => void, onReasoning?: (delta: string) => void,
    temperatureOverride?: number, maxTokensOverride?: number,
    reasoningEffort?: ReasoningEffort, reasoningControl?: ReasoningControlMode
  ): Promise<{ content: string; toolCalls: ToolCall[]; usage?: TokenUsage }> {
    return this.enqueue(async () => {
      const { temperature } = this.getConfig();
      const ctx = this.buildCallContext();
      return resolveProviderAdapter(ctx).streamChat(ctx, {
        model, messages, tools, signal, onToken, onReasoning,
        temperature: temperatureOverride ?? temperature, maxTokens: maxTokensOverride, reasoningEffort, reasoningControl,
      });
    });
  }
}
