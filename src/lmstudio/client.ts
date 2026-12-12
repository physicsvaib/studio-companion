import * as vscode from 'vscode';
import { ChatMessage, LMStudioModel, TokenUsage, ToolCall, ToolDefinition } from './types';
import { LMStudioLoadDefaults } from '../agent/contextConfig';
import { formatErrorDetails, logError } from '../logger';
import { fetchModelsList, postLoadModel, postUnloadModel } from './modelApi';
import { readSseChatStream } from './sseStreamParser';

export class LMStudioClient {
  private requestQueue: Promise<void> = Promise.resolve();

  private enqueue<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.requestQueue.then(fn, fn);
    this.requestQueue = run.then(() => undefined, () => undefined);
    return run;
  }

  private getConfig() {
    const cfg = vscode.workspace.getConfiguration('studioCompanion');
    const baseUrl = (cfg.get<string>('baseUrl') || 'http://localhost:1234').replace(/\/+$/, '');
    const apiToken = (cfg.get<string>('apiToken') || '').trim();
    const temperature = cfg.get<number>('temperature') ?? 0.2;
    return { baseUrl, apiToken, temperature };
  }

  private async safeFetch(url: string, init: RequestInit, action: string): Promise<Response> {
    try {
      return await fetch(url, init);
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') throw err;
      const { message } = formatErrorDetails(err);
      const isDropped = /ECONNRESET|ECONNREFUSED|terminated|socket hang up|other side closed/i.test(message);
      const hint = isDropped
        ? ' — LM Studio may have been closed or killed by the OS due to low memory (OOM). Lower context_length / default_context_limit in .studio_companion/config/context_config.json or close unused apps.'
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

  listModels(): Promise<LMStudioModel[]> {
    return fetchModelsList(this.getConfig().baseUrl, this.headers(), (u, i, a) => this.safeFetch(u, i, a));
  }

  loadModel(modelId: string, contextLength?: number | null, loadDefaults?: Partial<LMStudioLoadDefaults>): Promise<void> {
    return postLoadModel(this.getConfig().baseUrl, this.headers(), (u, i, a) => this.safeFetch(u, i, a), modelId, contextLength, loadDefaults);
  }

  unloadModel(instanceId: string): Promise<void> {
    return postUnloadModel(this.getConfig().baseUrl, this.headers(), (u, i, a) => this.safeFetch(u, i, a), instanceId);
  }

  completeOnce(model: string, messages: ChatMessage[], signal?: AbortSignal, temperatureOverride = 0.1): Promise<string> {
    return this.enqueue(async () => {
      const res = await this.safeFetch(`${this.getConfig().baseUrl}/v1/chat/completions`, {
        method: 'POST',
        headers: this.headers(),
        body: JSON.stringify({ model, messages, temperature: temperatureOverride, stream: false }),
        signal,
      }, `Chat completion (${model})`);
      if (!res.ok) throw new Error(`LM Studio error (${res.status}): ${await res.text().catch(() => '')}`);
      const json = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
      return json.choices?.[0]?.message?.content ?? '';
    });
  }

  streamChat(
    model: string,
    messages: ChatMessage[],
    tools: ToolDefinition[],
    signal: AbortSignal,
    onToken: (delta: string) => void,
    onReasoning?: (delta: string) => void,
    temperatureOverride?: number,
    maxTokensOverride?: number
  ): Promise<{ content: string; toolCalls: ToolCall[]; usage?: TokenUsage }> {
    return this.enqueue(async () => {
      const { baseUrl, temperature } = this.getConfig();
      const body: Record<string, unknown> = {
        model,
        messages,
        temperature: temperatureOverride ?? temperature,
        stream: true,
        stream_options: { include_usage: true },
      };
      if (typeof maxTokensOverride === 'number' && maxTokensOverride > 0) body.max_tokens = maxTokensOverride;
      if (tools.length > 0) {
        body.tools = tools;
        body.tool_choice = 'auto';
      }
      const res = await this.safeFetch(`${baseUrl}/v1/chat/completions`, {
        method: 'POST',
        headers: this.headers(),
        body: JSON.stringify(body),
        signal,
      }, `Stream chat (${model})`);
      if (!res.ok || !res.body) throw new Error(`LM Studio chat error (${res.status}): ${await res.text().catch(() => '')}`);
      return readSseChatStream(res.body, onToken, onReasoning);
    });
  }
}
