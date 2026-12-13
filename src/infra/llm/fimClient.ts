import { LocalProvider, applyProviderReasoning } from './providerDetect';
import { ChatMessage } from './types';

export interface InlineCompletionParams {
  baseUrl: string;
  headers: Record<string, string>;
  safeFetch: (url: string, init: RequestInit, action: string) => Promise<Response>;
  provider: LocalProvider;
  model: string;
  prefix: string;
  suffix: string;
  maxTokens: number;
  languageId: string;
  signal?: AbortSignal;
}

export async function requestInlineCompletion(p: InlineCompletionParams): Promise<string> {
  const fimPrompt = `<|fim_prefix|>${p.prefix}<|fim_suffix|>${p.suffix}<|fim_middle|>`;
  try {
    const fimRes = await p.safeFetch(`${p.baseUrl}/v1/completions`, {
      method: 'POST',
      headers: p.headers,
      body: JSON.stringify({
        model: p.model,
        prompt: fimPrompt,
        max_tokens: p.maxTokens,
        temperature: 0.1,
        stream: false,
        stop: ['\n\n', '<|fim_pad|>', '<|endoftext|>', '<|im_end|>'],
      }),
      signal: p.signal,
    }, `Inline FIM (${p.model})`);
    if (fimRes.ok) {
      const json = (await fimRes.json()) as { choices?: Array<{ text?: string }> };
      const text = json.choices?.[0]?.text;
      if (typeof text === 'string' && text.length > 0) return text;
    }
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') throw err;
  }

  if (p.signal?.aborted) return '';

  const messages: ChatMessage[] = [
    {
      role: 'system',
      content: 'You are a fast inline code completion engine. Return ONLY the exact code continuation at <CURSOR>, with no markdown fences and no explanation.',
    },
    {
      role: 'user',
      content: `Language: ${p.languageId}\nComplete at <CURSOR>:\n${p.prefix}<CURSOR>${p.suffix}`,
    },
  ];
  const body: Record<string, unknown> = {
    model: p.model,
    messages,
    max_tokens: p.maxTokens,
    temperature: 0.1,
    stream: false,
    stop: ['\n\n', '```'],
  };
  const effectiveMsgs = applyProviderReasoning(body, messages, p.provider, 'none', 'auto');
  let res = await p.safeFetch(`${p.baseUrl}/v1/chat/completions`, {
    method: 'POST',
    headers: p.headers,
    body: JSON.stringify({ ...body, messages: effectiveMsgs }),
    signal: p.signal,
  }, `Inline chat (${p.model})`);

  if (!res.ok && res.status === 400 && (body.reasoning_effort !== undefined || body.chat_template_kwargs !== undefined)) {
    const cleanBody = { ...body };
    delete cleanBody.reasoning_effort;
    delete cleanBody.chat_template_kwargs;
    res = await p.safeFetch(`${p.baseUrl}/v1/chat/completions`, {
      method: 'POST',
      headers: p.headers,
      body: JSON.stringify({ ...cleanBody, messages: effectiveMsgs }),
      signal: p.signal,
    }, `Inline chat (${p.model})`);
  }

  if (!res.ok) return '';
  const json = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
  return json.choices?.[0]?.message?.content ?? '';
}
