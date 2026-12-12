import { LMStudioModel } from './types';
import { LMStudioLoadDefaults } from '../agent/contextConfig';
import { formatErrorDetails, logError, logInfo, logWarn } from '../logger';

export type SafeFetchFn = (url: string, init: RequestInit, action: string) => Promise<Response>;

export async function fetchModelsList(
  baseUrl: string,
  headers: Record<string, string>,
  safeFetch: SafeFetchFn
): Promise<LMStudioModel[]> {
  const failures: string[] = [];
  for (const endpoint of ['/api/v1/models', '/api/v0/models', '/v1/models']) {
    try {
      const res = await safeFetch(`${baseUrl}${endpoint}`, { headers }, `GET ${endpoint}`);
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
        const isLoaded = m.state === 'loaded' || (Array.isArray(loadedInstances) && loadedInstances.length > 0);
        const id = (m.key as string) || (m.id as string);
        return {
          id,
          key: m.key as string | undefined,
          type: m.type as string | undefined,
          publisher: m.publisher as string | undefined,
          arch: m.arch as string | undefined,
          quantization: ((m.quantization as Record<string, unknown>)?.name as string | undefined) ?? (m.quantization as string | undefined),
          vision: m.type === 'vlm' || m.vision === true || /vl|vision|llava|pixtral|gemma-?3|minicpm-?v/i.test(`${id} ${(m.arch as string) || ''}`),
          state: isLoaded ? 'loaded' : 'not-loaded',
          max_context_length: typeof m.max_context_length === 'number' ? m.max_context_length : null,
          active_context_length:
            typeof instanceCfg?.context_length === 'number' ? instanceCfg.context_length
              : typeof m.loaded_context_length === 'number' ? m.loaded_context_length : null,
          instance_id: (firstInstance?.id as string) || (m.instance_id as string) || id,
        };
      });
    } catch (err) {
      failures.push(`${endpoint} -> ${formatErrorDetails(err).message}`);
    }
  }
  const detail = failures.join('; ');
  logError('LMStudioClient', `listModels failed for ${baseUrl}: ${detail}`);
  throw new Error(`Could not connect to LM Studio at ${baseUrl} (${detail}). Ensure the local server is running.`);
}

export async function postLoadModel(
  baseUrl: string,
  headers: Record<string, string>,
  safeFetch: SafeFetchFn,
  modelId: string,
  contextLength?: number | null,
  loadDefaults?: Partial<LMStudioLoadDefaults>
): Promise<void> {
  const effectiveCtx =
    typeof contextLength === 'number' && contextLength > 0 ? contextLength
      : typeof loadDefaults?.context_length === 'number' && loadDefaults.context_length > 0 ? loadDefaults.context_length : null;

  const fullPayload: Record<string, unknown> = { model: modelId };
  if (effectiveCtx !== null) fullPayload.context_length = effectiveCtx;
  if (typeof loadDefaults?.eval_batch_size === 'number' && loadDefaults.eval_batch_size > 0) fullPayload.eval_batch_size = loadDefaults.eval_batch_size;
  if (typeof loadDefaults?.max_concurrent_predictions === 'number' && loadDefaults.max_concurrent_predictions > 0) fullPayload.max_concurrent_predictions = loadDefaults.max_concurrent_predictions;
  if (typeof loadDefaults?.unified_kv_cache === 'boolean') fullPayload.unified_kv_cache = loadDefaults.unified_kv_cache;
  if (typeof loadDefaults?.gpu_offload === 'number' && loadDefaults.gpu_offload >= 0) fullPayload.gpu_offload = loadDefaults.gpu_offload;

  logInfo('LMStudioClient', `Loading model ${modelId} (ctx=${effectiveCtx ?? 'default'})`);
  let res = await safeFetch(`${baseUrl}/api/v1/models/load`, { method: 'POST', headers, body: JSON.stringify(fullPayload) }, `Load model ${modelId}`);
  if (!res.ok && (res.status === 400 || res.status === 422) && Object.keys(fullPayload).length > 1) {
    const minimal: Record<string, unknown> = { model: modelId };
    if (effectiveCtx !== null) minimal.context_length = effectiveCtx;
    logWarn('LMStudioClient', `Load model ${modelId} returned HTTP ${res.status}; retrying with minimal payload`);
    res = await safeFetch(`${baseUrl}/api/v1/models/load`, { method: 'POST', headers, body: JSON.stringify(minimal) }, `Load model ${modelId} (minimal)`);
  }
  if (!res.ok) throw new Error(`Failed to load model (${res.status}): ${await res.text()}`);
}

export async function postUnloadModel(
  baseUrl: string,
  headers: Record<string, string>,
  safeFetch: SafeFetchFn,
  instanceId: string
): Promise<void> {
  const res = await safeFetch(`${baseUrl}/api/v1/models/unload`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ instance_id: instanceId }),
  }, `Unload model ${instanceId}`);
  if (!res.ok) throw new Error(`Failed to unload model (${res.status}): ${await res.text()}`);
}
