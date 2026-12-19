import { getRuntimeHost } from '../../core/host/runtimeHost';
import { DEFAULT_STREAM_IDLE_TIMEOUT_SECONDS, resolveClampedInt } from '../../core/config/contextConfigTypes';
import { formatErrorDetails, logError } from '../../core/logging/logger';
import { LocalProvider } from './providerDetect';

export const RECOVERABLE_CONN_RE = /ECONNREFUSED|ECONNRESET|socket hang up|terminated|fetch failed|stream idle timeout|other side closed/i;
export const CONN_REFUSED_RE = /ECONNREFUSED/i;

export function isConnectionRefusedError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return CONN_REFUSED_RE.test(msg);
}

export function isRecoverableConnectionError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return RECOVERABLE_CONN_RE.test(msg);
}

export function computeBackoffMs(attempt: number, baseDelayMs = 3000, jitter = Math.random()): number {
  const exp = baseDelayMs * (2 ** Math.max(0, attempt - 1));
  return Math.round(exp * (1 + Math.min(1, Math.max(0, jitter)) * 0.3));
}

export function abortableDelay(ms: number, signal: AbortSignal): Promise<boolean> {
  return new Promise((resolve) => {
    if (signal.aborted) { resolve(false); return; }
    const timer = setTimeout(() => { signal.removeEventListener('abort', onAbort); resolve(true); }, ms);
    const onAbort = () => { clearTimeout(timer); resolve(false); };
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

export function readClientConfig() {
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

export function buildAuthHeaders(apiToken: string): Record<string, string> {
  const h: Record<string, string> = { 'Content-Type': 'application/json' };
  if (apiToken) h['Authorization'] = `Bearer ${apiToken}`;
  return h;
}

export async function safeFetchWithHint(url: string, init: RequestInit, action: string): Promise<Response> {
  try {
    return await fetch(url, init);
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') throw err;
    const { message } = formatErrorDetails(err);
    const isRefused = CONN_REFUSED_RE.test(message);
    const isDropped = /ECONNRESET|terminated|socket hang up|other side closed/i.test(message);
    const hint = isRefused
      ? ' — No server is listening on this port. Start Ollama/LM Studio (or wait if it is restarting).'
      : isDropped
        ? ' — Connection dropped mid-request (server crash, timeout, or OOM). Lower defaultContextLimit if this repeats.'
        : '';
    const wrapped = new Error(`${action} failed reaching ${url}: ${message}${hint}`);
    (wrapped as Error & { cause?: unknown }).cause = err;
    logError('LMStudioClient', `${action} network error`, wrapped);
    throw wrapped;
  }
}
