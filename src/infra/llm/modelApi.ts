import { LMStudioModel } from './types';
import { LMStudioLoadDefaults } from '../../core/config/contextConfig';
import { formatErrorDetails, logError, logInfo, logWarn } from '../../core/logging/logger';
import { withSpan } from '../../core/logging/tracer';
import { LocalProvider, ResolvedProvider, SafeFetchFn, fetchOllamaModels, getCachedProvider, mapOpenAiModels, setCachedProvider } from './providerDetect';

export type { SafeFetchFn };

export async function fetchModelsList(
  baseUrl: string,
  headers: Record<string, string>,
  safeFetch: SafeFetchFn,
  configuredProvider: LocalProvider = 'auto'
): Promise<LMStudioModel[]> {
  const failures: string[] = [];
  if (configuredProvider === 'ollama' || (configuredProvider === 'auto' && /:11434\b/i.test(baseUrl))) {
    try {
      const ollama = await fetchOllamaModels(baseUrl, headers, safeFetch);
      if (ollama) { setCachedProvider(baseUrl, 'ollama'); return ollama; }
    } catch (err) { failures.push(`/api/tags -> ${formatErrorDetails(err).message}`); }
  }

  const endpoints = configuredProvider === 'lmstudio' || configuredProvider === 'auto'
    ? ['/api/v1/models', '/api/v0/models', '/v1/models']
    : ['/v1/models'];

  for (const endpoint of endpoints) {
    try {
      const res = await safeFetch(`${baseUrl}${endpoint}`, { headers }, `GET ${endpoint}`);
      if (!res.ok) {
        const body = await res.text().catch(() => '');
        failures.push(`${endpoint} -> HTTP ${res.status}${body ? `: ${body.slice(0, 120)}` : ''}`);
        continue;
      }
      const json = (await res.json()) as Record<string, unknown>;
      const rawList = (json.models || json.data || []) as Array<Record<string, unknown>>;
      const isLms = endpoint.startsWith('/api/');
      const resolved: ResolvedProvider = configuredProvider !== 'auto'
        ? configuredProvider
        : isLms ? 'lmstudio' : /:8000\b/i.test(baseUrl) ? 'vllm' : /:8080\b/i.test(baseUrl) ? 'llamacpp' : 'openai-compatible';
      setCachedProvider(baseUrl, resolved);
      return mapOpenAiModels(rawList, !isLms);
    } catch (err) {
      failures.push(`${endpoint} -> ${formatErrorDetails(err).message}`);
    }
  }

  if (configuredProvider === 'auto' && !/:11434\b/i.test(baseUrl)) {
    try {
      const ollama = await fetchOllamaModels(baseUrl, headers, safeFetch);
      if (ollama) { setCachedProvider(baseUrl, 'ollama'); return ollama; }
    } catch (err) { failures.push(`/api/tags -> ${formatErrorDetails(err).message}`); }
  }

  const detail = failures.join('; ');
  logError('LMStudioClient', `listModels failed for ${baseUrl}: ${detail}`);
  throw new Error(`Could not connect to local LLM server at ${baseUrl} (${detail}). Ensure LM Studio / Ollama / vLLM is running.`);
}

export async function postLoadModel(
  baseUrl: string,
  headers: Record<string, string>,
  safeFetch: SafeFetchFn,
  modelId: string,
  contextLength?: number | null,
  loadDefaults?: Partial<LMStudioLoadDefaults>,
  configuredProvider: LocalProvider = 'auto'
): Promise<void> {
  const provider = getCachedProvider(baseUrl, configuredProvider);
  const effectiveCtx =
    typeof contextLength === 'number' && contextLength > 0 ? contextLength
      : typeof loadDefaults?.context_length === 'number' && loadDefaults.context_length > 0 ? loadDefaults.context_length : null;
  return withSpan('model.load', { model: modelId, provider, ctx: effectiveCtx ?? 0 }, async (span) => {
    if (provider === 'ollama') {
      logInfo('OllamaClient', `Warming model ${modelId} (num_ctx=${effectiveCtx ?? 'default'})`);
      const body: Record<string, unknown> = { model: modelId, messages: [], keep_alive: '10m' };
      if (effectiveCtx !== null) body.options = { num_ctx: effectiveCtx };
      const res = await safeFetch(`${baseUrl}/api/chat`, { method: 'POST', headers, body: JSON.stringify(body) }, `Warm Ollama model ${modelId}`);
      if (!res.ok) throw new Error(`Failed to warm Ollama model (${res.status}): ${await res.text()}`);
      return;
    }
    if (provider !== 'lmstudio') return;

    const fullPayload: Record<string, unknown> = { model: modelId };
    if (effectiveCtx !== null) fullPayload.context_length = effectiveCtx;
    if (typeof loadDefaults?.eval_batch_size === 'number' && loadDefaults.eval_batch_size > 0) fullPayload.eval_batch_size = loadDefaults.eval_batch_size;
    if (typeof loadDefaults?.max_concurrent_predictions === 'number' && loadDefaults.max_concurrent_predictions > 0) fullPayload.max_concurrent_predictions = loadDefaults.max_concurrent_predictions;
    if (typeof loadDefaults?.unified_kv_cache === 'boolean') fullPayload.unified_kv_cache = loadDefaults.unified_kv_cache;
    if (typeof loadDefaults?.gpu_offload === 'number' && loadDefaults.gpu_offload >= 0) fullPayload.gpu_offload = loadDefaults.gpu_offload;
    if (typeof loadDefaults?.cpu_threads === 'number' && loadDefaults.cpu_threads > 0) fullPayload.cpu_threads = loadDefaults.cpu_threads;

    logInfo('LMStudioClient', `Loading model ${modelId} payload=${JSON.stringify(fullPayload)}`);
    let res = await safeFetch(`${baseUrl}/api/v1/models/load`, { method: 'POST', headers, body: JSON.stringify(fullPayload) }, `Load model ${modelId}`);
    if (!res.ok && (res.status === 400 || res.status === 422) && Object.keys(fullPayload).length > 1) {
      const errBody = await res.text().catch(() => '');
      const minimal: Record<string, unknown> = { model: modelId };
      if (effectiveCtx !== null) minimal.context_length = effectiveCtx;
      span.addEvent('fallback_minimal_payload', { status: res.status, error: errBody.slice(0, 220) });
      logWarn('LMStudioClient', `Load model ${modelId} returned HTTP ${res.status} (${errBody.slice(0, 220)}); retrying minimal=${JSON.stringify(minimal)}`);
      res = await safeFetch(`${baseUrl}/api/v1/models/load`, { method: 'POST', headers, body: JSON.stringify(minimal) }, `Load model ${modelId} (minimal)`);
    }
    if (!res.ok) throw new Error(`Failed to load model (${res.status}): ${await res.text()}`);
  });
}

export async function postUnloadModel(
  baseUrl: string,
  headers: Record<string, string>,
  safeFetch: SafeFetchFn,
  instanceId: string,
  configuredProvider: LocalProvider = 'auto'
): Promise<void> {
  const provider = getCachedProvider(baseUrl, configuredProvider);
  return withSpan('model.unload', { instance: instanceId, provider }, async () => {
    logInfo('LMStudioClient', `Unloading instance="${instanceId}" provider=${provider}`);
    if (provider === 'ollama') {
      const res = await safeFetch(`${baseUrl}/api/chat`, {
        method: 'POST', headers, body: JSON.stringify({ model: instanceId, messages: [], keep_alive: 0 }),
      }, `Unload Ollama model ${instanceId}`);
      if (!res.ok) throw new Error(`Failed to unload Ollama model (${res.status}): ${await res.text()}`);
      return;
    }
    if (provider !== 'lmstudio') return;
    const res = await safeFetch(`${baseUrl}/api/v1/models/unload`, {
      method: 'POST', headers, body: JSON.stringify({ instance_id: instanceId }),
    }, `Unload model ${instanceId}`);
    if (!res.ok) throw new Error(`Failed to unload model (${res.status}): ${await res.text()}`);
  });
}
