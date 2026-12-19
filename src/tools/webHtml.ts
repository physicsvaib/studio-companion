export interface WebSearchResult {
  title: string;
  url: string;
  snippet: string;
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
};

export function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&#(\d+);/g, (_m, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_m, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&([a-z]+);/gi, (m, k) => NAMED_ENTITIES[k.toLowerCase()] ?? m);
}

export function stripHtmlToText(html: string): string {
  const cleaned = html
    .replace(/<(script|style|noscript|svg|template)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<\/?(p|div|br|li|tr|h[1-6]|section|article|header|footer|blockquote|pre)\b[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ');
  return decodeHtmlEntities(cleaned)
    .replace(/[ \t\f\v]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function unwrapDdgUrl(rawHref: string): string {
  const href = decodeHtmlEntities(rawHref.trim());
  if (!href) return '';
  if (href.startsWith('//')) {
    try {
      const parsed = new URL(`https:${href}`);
      const uddg = parsed.searchParams.get('uddg');
      if (uddg) return uddg;
      return parsed.href;
    } catch { return `https:${href}`; }
  }
  try {
    const parsed = new URL(href, 'https://html.duckduckgo.com');
    const uddg = parsed.searchParams.get('uddg');
    if (uddg) return uddg;
    return parsed.href;
  } catch { return href; }
}

export function parseDdgHtml(html: string, maxResults: number): WebSearchResult[] {
  const results: WebSearchResult[] = [];
  const blockRe = /class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>([\s\S]*?)(?=class="result__a"|$)/gi;
  let match: RegExpExecArray | null;
  while ((match = blockRe.exec(html)) !== null && results.length < maxResults) {
    const url = unwrapDdgUrl(match[1]);
    const title = stripHtmlToText(match[2]).replace(/\s+/g, ' ').trim();
    const tail = match[3] || '';
    const snipMatch = tail.match(/class="result__snippet"[^>]*>([\s\S]*?)<\/(?:a|div)>/i);
    const snippet = snipMatch ? stripHtmlToText(snipMatch[1]).replace(/\s+/g, ' ').trim() : '';
    if (url && title) results.push({ title, url, snippet });
  }
  return results;
}

export function formatSearchResults(provider: string, query: string, results: WebSearchResult[]): string {
  if (!results.length) return `No web search results found for "${query}" (${provider}).`;
  const lines = results.map((r, i) => `${i + 1}. ${r.title}\n   URL: ${r.url}${r.snippet ? `\n   ${r.snippet}` : ''}`);
  return `Web search results (${provider}) for "${query}":\n\n${lines.join('\n\n')}`;
}
