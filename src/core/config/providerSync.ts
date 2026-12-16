export const PROVIDER_DEFAULT_URLS: Record<string, string> = {
  lmstudio: 'http://localhost:1234',
  ollama: 'http://localhost:11434',
  vllm: 'http://localhost:8000',
  llamacpp: 'http://localhost:8080',
};

const STANDARD_PORT_RE = /^https?:\/\/(?:localhost|127\.0\.0\.1):(1234|11434|8000|8080)\/?$/i;

export function resolveBaseUrlForProviderChange(newProvider: string, currentUrl: string): string | null {
  const target = PROVIDER_DEFAULT_URLS[newProvider];
  if (!target) return null;
  const trimmed = currentUrl.trim().replace(/\/+$/, '');
  if (!trimmed || STANDARD_PORT_RE.test(trimmed)) {
    return trimmed === target ? null : target;
  }
  return null;
}

export function resolveProviderForUrlChange(newUrl: string, currentProvider: string): string | null {
  const trimmed = newUrl.trim();
  let target: string | null = null;
  if (/:11434(?:\/|$)/.test(trimmed)) target = 'ollama';
  else if (/:1234(?:\/|$)/.test(trimmed)) target = 'lmstudio';
  else if (/:8000(?:\/|$)/.test(trimmed)) target = 'vllm';
  else if (/:8080(?:\/|$)/.test(trimmed)) target = 'llamacpp';
  if (!target || target === currentProvider) return null;
  return target;
}
