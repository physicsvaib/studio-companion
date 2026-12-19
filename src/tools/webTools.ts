import { getRuntimeHost } from '../core/host/runtimeHost';
import { ToolExecutionResult } from './registry';
import { WebSearchResult, formatSearchResults, parseDdgHtml, stripHtmlToText } from './webHtml';

const DEFAULT_SEARXNG_URL = 'http://localhost:8080';
const FETCH_TIMEOUT_MS = 15000;
const USER_AGENT = 'Mozilla/5.0 (compatible; StudioCompanion/1.0)';

function clampInt(val: unknown, fallback: number, min: number, max: number): number {
  const n = Math.round(Number(val));
  return Number.isFinite(n) && n > 0 ? Math.min(max, Math.max(min, n)) : fallback;
}

async function searchDuckDuckGo(query: string, maxResults: number): Promise<string> {
  const target = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`;
  const res = await fetch(target, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'text/html' },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!res.ok) return `Tool error: DuckDuckGo search failed (HTTP ${res.status}). Try switching to SearXNG in Settings.`;
  const html = await res.text();
  if (/anomaly-modal|captcha/i.test(html) && !/class="result__a"/i.test(html)) {
    return 'Tool error: DuckDuckGo temporarily rate-limited this request. Switch to SearXNG in Settings ("Setup / Start SearXNG (Docker)") for unlimited local metasearch.';
  }
  return formatSearchResults('DuckDuckGo', query, parseDdgHtml(html, maxResults));
}

async function searchSearxng(baseUrl: string, query: string, maxResults: number): Promise<string> {
  const cleanBase = (baseUrl || DEFAULT_SEARXNG_URL).replace(/\/+$/, '');
  const endpoint = `${cleanBase}/search?q=${encodeURIComponent(query)}&format=json`;
  let res: Response;
  try {
    res = await fetch(endpoint, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return `Tool error: Could not reach SearXNG at ${cleanBase} (${msg}). Run "Studio Companion: Setup / Start SearXNG (Docker)" or switch webSearchProvider back to "ddg".`;
  }
  if (!res.ok) {
    const hint = res.status === 403 ? ' Ensure JSON format is enabled in SearXNG settings.yml (formats: [html, json]).' : '';
    return `Tool error: SearXNG returned HTTP ${res.status} from ${cleanBase}.${hint}`;
  }
  const data = (await res.json()) as { results?: Array<{ title?: string; url?: string; content?: string }> };
  const results: WebSearchResult[] = (data.results || [])
    .filter((r) => r && r.url && r.title)
    .slice(0, maxResults)
    .map((r) => ({ title: String(r.title).trim(), url: String(r.url).trim(), snippet: stripHtmlToText(String(r.content || '')).replace(/\s+/g, ' ').trim() }));
  return formatSearchResults('SearXNG', query, results);
}

async function fetchUrlText(rawUrl: string, maxChars: number): Promise<string> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch { return `Tool error: Invalid URL "${rawUrl}". Provide an absolute http:// or https:// URL.`; }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return `Tool error: Unsupported protocol "${parsed.protocol}". Only http: and https: URLs are allowed.`;
  }
  const res = await fetch(parsed.href, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'text/html,text/plain,application/json;q=0.9,*/*;q=0.5' },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!res.ok) return `Tool error: Fetching ${parsed.href} failed (HTTP ${res.status}).`;
  const ctype = (res.headers.get('content-type') || '').toLowerCase();
  const body = await res.text();
  const text = ctype.includes('html') ? stripHtmlToText(body) : body.trim();
  if (!text) return `Fetched ${parsed.href} (${ctype || 'unknown'}), but no readable text was found.`;
  return text.length > maxChars ? `${text.slice(0, maxChars)}\n\n[truncated at ${maxChars} chars]` : text;
}

export async function executeWebTool(name: string, args: Record<string, unknown>): Promise<ToolExecutionResult | null> {
  if (name === 'web_search') {
    const query = String(args.query || '').trim();
    if (!query) return { output: 'Tool error: Missing required "query" argument for web_search.' };
    const maxResults = clampInt(args.max_results, 5, 1, 10);
    const host = getRuntimeHost();
    const provider = String(host.getSetting<string>('webSearchProvider') || 'ddg').toLowerCase();
    const searxngUrl = String(host.getSetting<string>('searxngUrl') || DEFAULT_SEARXNG_URL).trim();
    return { output: provider === 'searxng' ? await searchSearxng(searxngUrl, query, maxResults) : await searchDuckDuckGo(query, maxResults) };
  }
  if (name === 'fetch_url') {
    const url = String(args.url || '').trim();
    if (!url) return { output: 'Tool error: Missing required "url" argument for fetch_url.' };
    return { output: await fetchUrlText(url, clampInt(args.max_chars, 6000, 500, 20000)) };
  }
  return null;
}
