import { LMStudioModel } from './types';
import { LocalProvider, ResolvedProvider, applyProviderReasoning } from './providerReasoning';
import { logWarn } from '../../core/logging/logger';

export type { LocalProvider, ResolvedProvider };
export { applyProviderReasoning };

export type SafeFetchFn = (url: string, init: RequestInit, action: string) => Promise<Response>;

const detectedByUrl = new Map<string, ResolvedProvider>();

export function getCachedProvider(baseUrl: string, configured: LocalProvider): ResolvedProvider {
  if (configured !== 'auto') return configured;
  const cached = detectedByUrl.get(baseUrl);
  if (cached) return cached;
  if (/:11434\b/i.test(baseUrl)) return 'ollama';
  if (/:8000\b/i.test(baseUrl)) return 'vllm';
  if (/:8080\b/i.test(baseUrl)) return 'llamacpp';
  return 'lmstudio';
}

export function setCachedProvider(baseUrl: string, provider: ResolvedProvider): void {
  detectedByUrl.set(baseUrl, provider);
}

export function mapOpenAiModels(rawList: Array<Record<string, unknown>>, fallbackLoaded: boolean): LMStudioModel[] {
  return rawList.map((m) => {
    const loadedInstances = m.loaded_instances as Array<Record<string, unknown>> | undefined;
    const firstInstance = loadedInstances?.[0];
    const instanceCfg = firstInstance?.config as Record<string, unknown> | undefined;
    const isLoaded = fallbackLoaded || m.state === 'loaded' || (Array.isArray(loadedInstances) && loadedInstances.length > 0);
    const id = (m.key as string) || (m.id as string);
    return {
      id,
      key: m.key as string | undefined,
      type: m.type as string | undefined,
      publisher: (m.publisher as string | undefined) || (m.owned_by as string | undefined),
      arch: m.arch as string | undefined,
      quantization: ((m.quantization as Record<string, unknown>)?.name as string | undefined) ?? (m.quantization as string | undefined),
      vision: m.type === 'vlm' || m.vision === true || /vl|vision|llava|pixtral|gemma-?3|minicpm-?v/i.test(`${id} ${(m.arch as string) || ''}`),
      state: isLoaded ? 'loaded' : 'not-loaded',
      max_context_length: typeof m.max_context_length === 'number' ? m.max_context_length : typeof m.max_model_len === 'number' ? m.max_model_len : null,
      active_context_length:
        typeof instanceCfg?.context_length === 'number' ? instanceCfg.context_length
          : typeof m.loaded_context_length === 'number' ? m.loaded_context_length : null,
      instance_id: (firstInstance?.id as string) || (m.instance_id as string) || id,
    };
  });
}

export async function fetchOllamaModels(
  baseUrl: string,
  headers: Record<string, string>,
  safeFetch: SafeFetchFn
): Promise<LMStudioModel[] | null> {
  const tagsRes = await safeFetch(`${baseUrl}/api/tags`, { headers }, 'GET /api/tags');
  if (!tagsRes.ok) return null;
  const tagsJson = (await tagsRes.json()) as { models?: Array<Record<string, unknown>> };
  const psMap = new Map<string, number | null>();
  try {
    const psRes = await safeFetch(`${baseUrl}/api/ps`, { headers }, 'GET /api/ps');
    if (psRes.ok) {
      const psJson = (await psRes.json()) as { models?: Array<Record<string, unknown>> };
      for (const p of psJson.models || []) {
        const name = String(p.model || p.name || '');
        if (name) psMap.set(name, typeof p.context_length === 'number' ? p.context_length : null);
      }
    }
  } catch (err) {
    logWarn('ProviderDetect', 'Optional /api/ps probe failed', err);
  }
  return (tagsJson.models || []).map((m) => {
    const id = String(m.model || m.name || '');
    const details = (m.details as Record<string, unknown> | undefined) || {};
    const isLoaded = psMap.has(id);
    return {
      id,
      arch: details.family as string | undefined,
      quantization: details.quantization_level as string | undefined,
      vision: /vl|vision|llava|gemma3|minicpm/i.test(`${id} ${String(details.family || '')}`),
      state: isLoaded ? 'loaded' : 'not-loaded',
      max_context_length: null,
      active_context_length: psMap.get(id) ?? null,
      instance_id: id,
    };
  });
}
