import { LMStudioModel } from './types';
import { formatErrorDetails, logError } from '../../core/logging/logger';
import { LocalProvider, ResolvedProvider, SafeFetchFn, fetchOllamaModels, mapOpenAiModels, setCachedProvider } from './providerDetect';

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
