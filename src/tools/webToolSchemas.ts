import { ToolDefinition } from '../infra/llm/types';

export const WEB_TOOLS: ToolDefinition[] = [
  {
    type: 'function',
    function: {
      name: 'web_search',
      description: 'Search the web using the configured unlimited provider (DuckDuckGo by default, or self-hosted SearXNG). Returns titles, URLs, and snippets.',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Search query string.' },
          max_results: { type: 'number', description: 'Number of results to return (1-10, default 5).' },
        },
        required: ['query'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'fetch_url',
      description: 'Fetch a public http/https webpage and return its readable text content (HTML stripped).',
      parameters: {
        type: 'object',
        properties: {
          url: { type: 'string', description: 'Absolute http:// or https:// URL to fetch.' },
          max_chars: { type: 'number', description: 'Maximum characters to return (500-20000, default 6000).' },
        },
        required: ['url'],
      },
    },
  },
];
