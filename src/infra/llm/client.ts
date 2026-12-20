import { ChatMessage, LMStudioModel, TokenUsage, ToolCall, ToolDefinition } from './types';
import { LMStudioLoadDefaults, ReasoningControlMode, ReasoningEffort } from '../../core/config/contextConfigTypes';
import { fetchModelsList, postLoadModel, postUnloadModel } from './modelApi';
import { getCachedProvider } from './providerDetect';
import { ProviderCallContext, resolveProviderAdapter } from './providerAdapter';
import { buildAuthHeaders, readClientConfig, safeFetchWithHint } from './clientNetwork';
import { withHostLock } from './hostLock';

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

  private buildCallContext(): ProviderCallContext {
    const cfg = readClientConfig();
    return {
      baseUrl: cfg.baseUrl,
      headers: buildAuthHeaders(cfg.apiToken),
      safeFetch: safeFetchWithHint,
      provider: getCachedProvider(cfg.baseUrl, cfg.provider),
      ollamaUseNativeChat: cfg.ollamaUseNativeChat,
      numCtx: cfg.numCtx,
      streamIdleTimeoutMs: cfg.streamIdleTimeoutMs,
    };
  }

  listModels(): Promise<LMStudioModel[]> {
    const { baseUrl, apiToken, provider } = readClientConfig();
    return fetchModelsList(baseUrl, buildAuthHeaders(apiToken), safeFetchWithHint, provider);
  }

  loadModel(modelId: string, contextLength?: number | null, loadDefaults?: Partial<LMStudioLoadDefaults>): Promise<void> {
    const { baseUrl, apiToken, provider } = readClientConfig();
    return postLoadModel(baseUrl, buildAuthHeaders(apiToken), safeFetchWithHint, modelId, contextLength, loadDefaults, provider);
  }

  unloadModel(instanceId: string): Promise<void> {
    const { baseUrl, apiToken, provider } = readClientConfig();
    return postUnloadModel(baseUrl, buildAuthHeaders(apiToken), safeFetchWithHint, instanceId, provider);
  }

  completeInline(model: string, prefix: string, suffix: string, maxTokens: number, languageId: string, signal?: AbortSignal): Promise<string> {
    return this.enqueue(async () => {
      const ctx = this.buildCallContext();
      return withHostLock(ctx.baseUrl, signal, () => resolveProviderAdapter(ctx).completeInline(ctx, model, prefix, suffix, maxTokens, languageId, signal));
    }, 'low');
  }

  completeOnce(model: string, messages: ChatMessage[], signal?: AbortSignal, temperatureOverride = 0.1): Promise<string> {
    return this.enqueue(async () => {
      const ctx = this.buildCallContext();
      return withHostLock(ctx.baseUrl, signal, () => resolveProviderAdapter(ctx).completeOnce(ctx, model, messages, signal, temperatureOverride));
    }, 'low');
  }

  streamChat(
    model: string, messages: ChatMessage[], tools: ToolDefinition[], signal: AbortSignal,
    onToken: (delta: string) => void, onReasoning?: (delta: string) => void,
    temperatureOverride?: number, maxTokensOverride?: number,
    reasoningEffort?: ReasoningEffort, reasoningControl?: ReasoningControlMode
  ): Promise<{ content: string; toolCalls: ToolCall[]; usage?: TokenUsage }> {
    return this.enqueue(async () => {
      const { temperature } = readClientConfig();
      const ctx = this.buildCallContext();
      return withHostLock(ctx.baseUrl, signal, () => resolveProviderAdapter(ctx).streamChat(ctx, {
        model, messages, tools, signal, onToken, onReasoning,
        temperature: temperatureOverride ?? temperature, maxTokens: maxTokensOverride, reasoningEffort, reasoningControl,
      }));
    });
  }
}
