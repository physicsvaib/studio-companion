import * as vscode from 'vscode';
import { ChatMessage, LMStudioModel, TokenUsage, ToolCall, ToolDefinition } from './types';
import { LMStudioLoadDefaults } from '../agent/contextConfig';
import { formatErrorDetails, logError, logInfo, logWarn } from '../logger';

export class LMStudioClient {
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
      if (err instanceof Error && err.name === 'AbortError') {
        throw err;
      }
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
    if (apiToken) {
      h['Authorization'] = `Bearer ${apiToken}`;
    }
    return h;
  }

  async listModels(): Promise<LMStudioModel[]> {
    const { baseUrl } = this.getConfig();
    const failures: string[] = [];

    for (const endpoint of ['/api/v1/models', '/api/v0/models', '/v1/models']) {
      try {
        const res = await this.safeFetch(`${baseUrl}${endpoint}`, { headers: this.headers() }, `GET ${endpoint}`);
        if (!res.ok) {
          const body = await res.text().catch(() => '');
          failures.push(`${endpoint} -> HTTP ${res.status}${body ? `: ${body.slice(0, 120)}` : ''}`);
          continue;
        }
        const json = (await res.json()) as Record<string, unknown>;
        const rawList = (json.models || json.data || []) as Array<Record<string, unknown>>;
        return rawList.map((m) => {
          const loadedInstances = m.loaded_instances as Array<Record<string, unknown>> | undefined;
          const firstInstance = loadedInstances?.[0];
          const instanceCfg = firstInstance?.config as Record<string, unknown> | undefined;
          const isLoaded =
            m.state === 'loaded' || (Array.isArray(loadedInstances) && loadedInstances.length > 0);
          const instanceId =
            (firstInstance?.id as string | undefined) ||
            (m.instance_id as string | undefined) ||
            (m.key as string | undefined) ||
            (m.id as string);

          const activeCtx =
            typeof instanceCfg?.context_length === 'number'
              ? instanceCfg.context_length
              : typeof m.loaded_context_length === 'number'
                ? (m.loaded_context_length as number)
                : null;

          const maxCtx =
            typeof m.max_context_length === 'number' ? (m.max_context_length as number) : null;

          return {
            id: (m.key as string) || (m.id as string),
            key: m.key as string | undefined,
            type: m.type as string | undefined,
            publisher: m.publisher as string | undefined,
            arch: m.arch as string | undefined,
            quantization:
              ((m.quantization as Record<string, unknown>)?.name as string | undefined) ??
              (m.quantization as string | undefined),
            vision:
              m.type === 'vlm' ||
              m.vision === true ||
              /vl|vision|llava|pixtral|gemma-?3|minicpm-?v/i.test(`${(m.key as string) || (m.id as string)} ${(m.arch as string) || ''}`),
            state: isLoaded ? 'loaded' : 'not-loaded',
            max_context_length: maxCtx,
            active_context_length: activeCtx,
            instance_id: instanceId,
          };
        });
      } catch (err) {
        const { message } = formatErrorDetails(err);
        failures.push(`${endpoint} -> ${message}`);
      }
    }

    const detail = failures.join('; ');
    logError('LMStudioClient', `listModels failed for ${baseUrl}: ${detail}`);
    throw new Error(`Could not connect to LM Studio at ${baseUrl} (${detail}). Ensure the local server is running.`);
  }

  async loadModel(
    modelId: string,
    contextLength?: number | null,
    loadDefaults?: Partial<LMStudioLoadDefaults>
  ): Promise<void> {
    const { baseUrl } = this.getConfig();
    const effectiveCtx =
      typeof contextLength === 'number' && contextLength > 0
        ? contextLength
        : typeof loadDefaults?.context_length === 'number' && loadDefaults.context_length > 0
          ? loadDefaults.context_length
          : null;

    const fullPayload: Record<string, unknown> = { model: modelId };
    if (effectiveCtx !== null) fullPayload.context_length = effectiveCtx;
    if (typeof loadDefaults?.eval_batch_size === 'number' && loadDefaults.eval_batch_size > 0) {
      fullPayload.eval_batch_size = loadDefaults.eval_batch_size;
    }
    if (
      typeof loadDefaults?.max_concurrent_predictions === 'number' &&
      loadDefaults.max_concurrent_predictions > 0
    ) {
      fullPayload.max_concurrent_predictions = loadDefaults.max_concurrent_predictions;
    }
    if (typeof loadDefaults?.unified_kv_cache === 'boolean') {
      fullPayload.unified_kv_cache = loadDefaults.unified_kv_cache;
    }
    if (typeof loadDefaults?.gpu_offload === 'number' && loadDefaults.gpu_offload >= 0) {
      fullPayload.gpu_offload = loadDefaults.gpu_offload;
    }

    logInfo('LMStudioClient', `Loading model ${modelId} (ctx=${effectiveCtx ?? 'default'})`);
    let res = await this.safeFetch(`${baseUrl}/api/v1/models/load`, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify(fullPayload),
    }, `Load model ${modelId}`);

    // If LM Studio rejects an optional load field (400/422), retry with minimal { model, context_length }
    if (!res.ok && (res.status === 400 || res.status === 422) && Object.keys(fullPayload).length > 1) {
      const minimalPayload: Record<string, unknown> = { model: modelId };
      if (effectiveCtx !== null) minimalPayload.context_length = effectiveCtx;
      logWarn('LMStudioClient', `Load model ${modelId} returned HTTP ${res.status}; retrying with minimal payload`);
      res = await this.safeFetch(`${baseUrl}/api/v1/models/load`, {
        method: 'POST',
        headers: this.headers(),
        body: JSON.stringify(minimalPayload),
      }, `Load model ${modelId} (minimal)`);
    }

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Failed to load model (${res.status}): ${text}`);
    }
  }

  async unloadModel(instanceId: string): Promise<void> {
    const { baseUrl } = this.getConfig();
    const res = await this.safeFetch(`${baseUrl}/api/v1/models/unload`, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify({ instance_id: instanceId }),
    }, `Unload model ${instanceId}`);
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Failed to unload model (${res.status}): ${text}`);
    }
  }

  async completeOnce(
    model: string,
    messages: ChatMessage[],
    signal?: AbortSignal
  ): Promise<string> {
    const { baseUrl } = this.getConfig();
    const res = await this.safeFetch(`${baseUrl}/v1/chat/completions`, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify({
        model,
        messages,
        temperature: 0.1,
        stream: false,
      }),
      signal,
    }, `Chat completion (${model})`);

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`LM Studio error (${res.status}): ${text}`);
    }

    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    return json.choices?.[0]?.message?.content ?? '';
  }

  async streamChat(
    model: string,
    messages: ChatMessage[],
    tools: ToolDefinition[],
    signal: AbortSignal,
    onToken: (delta: string) => void,
    onReasoning?: (delta: string) => void
  ): Promise<{ content: string; toolCalls: ToolCall[]; usage?: TokenUsage }> {
    const { baseUrl, temperature } = this.getConfig();

    const body: Record<string, unknown> = {
      model,
      messages,
      temperature,
      stream: true,
      stream_options: { include_usage: true },
    };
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

    if (!res.ok || !res.body) {
      const text = await res.text().catch(() => '');
      throw new Error(`LM Studio chat error (${res.status}): ${text}`);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';
    let fullContent = '';
    let usage: TokenUsage | undefined;
    const toolCallMap = new Map<number, ToolCall>();

    let inThinkTag = false;
    let tagCarry = '';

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
              if (safe) {
                fullContent += safe;
                onToken(safe);
              }
              tagCarry = text.slice(partialIdx);
              break;
            }
            fullContent += text;
            onToken(text);
            break;
          } else {
            const before = text.slice(0, openIdx);
            if (before) {
              fullContent += before;
              onToken(before);
            }
            inThinkTag = true;
            text = text.slice(openIdx + 7);
          }
        } else {
          const closeIdx = text.indexOf('</think>');
          if (closeIdx === -1) {
            const partialIdx = text.lastIndexOf('<');
            if (partialIdx !== -1 && '</think>'.startsWith(text.slice(partialIdx))) {
              const safe = text.slice(0, partialIdx);
              if (safe) onReasoning?.(safe);
              tagCarry = text.slice(partialIdx);
              break;
            }
            onReasoning?.(text);
            break;
          } else {
            const thought = text.slice(0, closeIdx);
            if (thought) onReasoning?.(thought);
            inThinkTag = false;
            text = text.slice(closeIdx + 8);
          }
        }
      }
    };

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line || !line.startsWith('data:')) continue;
        const payload = line.slice(5).trim();
        if (payload === '[DONE]') continue;

        try {
          const parsed = JSON.parse(payload) as {
            error?: { message?: string } | string;
            usage?: TokenUsage;
            choices?: Array<{
              delta?: {
                content?: string;
                reasoning_content?: string;
                reasoning?: string;
                tool_calls?: Array<{
                  index: number;
                  id?: string;
                  function?: { name?: string; arguments?: string };
                }>;
              };
            }>;
          };

          if (parsed.error) {
            const errMsg =
              typeof parsed.error === 'string'
                ? parsed.error
                : parsed.error.message || JSON.stringify(parsed.error);
            throw new Error(`LM Studio stream error: ${errMsg}`);
          }

          if (parsed.usage) {
            usage = parsed.usage;
          }

          const delta = parsed.choices?.[0]?.delta;
          if (!delta) continue;

          const reasoningDelta = delta.reasoning_content || delta.reasoning;
          if (reasoningDelta) {
            onReasoning?.(reasoningDelta);
          }

          if (delta.content) {
            emitContentChunk(delta.content);
          }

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
          if (err instanceof Error && err.message.startsWith('LM Studio stream error:')) {
            throw err;
          }
          logWarn('LMStudioClient:SSE', `Malformed SSE chunk: ${payload.slice(0, 160)}`, err);
        }
      }
    }

    if (tagCarry) {
      if (inThinkTag) {
        onReasoning?.(tagCarry);
      } else {
        fullContent += tagCarry;
        onToken(tagCarry);
      }
    }

    const toolCalls = Array.from(toolCallMap.entries())
      .sort(([a], [b]) => a - b)
      .map(([, tc]) => tc);

    return { content: fullContent, toolCalls, usage };
  }
}
