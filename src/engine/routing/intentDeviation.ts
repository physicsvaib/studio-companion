import { LMStudioClient } from '../../infra/llm/client';
import { ChatMessage } from '../../infra/llm/types';

export interface DeviationCheckResult {
  deviates: boolean;
  reason: string;
  supersedeNote: string;
}

const DEVIATION_SIGNAL_RE = /\b(instead\s+of|rather\s+than|scratch\s+that|forget\s+that|never\s*mind|drop\s+that|cancel\s+that|change\s+of\s+plan|don'?t\s+(create|make|add|use|build)|not\s+a\s+new|why\s+(would|are|did)\s+we|we\s+already\s+have|just\s+(reuse|use)|consolidate\s+into|actually\b)/i;

const STRONG_DEVIATION_RE = /\b(instead\s+of|scratch\s+that|forget\s+that|never\s*mind|change\s+of\s+plan|why\s+would\s+we|we\s+already\s+have)\b/i;

export function hasDeviationSignal(text: string): boolean {
  return DEVIATION_SIGNAL_RE.test(text.trim());
}

export function extractLastUserIntent(history: ChatMessage[]): string {
  for (let i = history.length - 1; i >= 0; i--) {
    const m = history[i];
    if (m.role !== 'user' || typeof m.content !== 'string') continue;
    const raw = m.content.trim();
    if (!raw || raw.startsWith('[System state update:') || raw.startsWith('[Intent Update')) continue;
    return raw.slice(0, 600);
  }
  return '';
}

function parseDeviationJson(raw: string): { deviates?: boolean; reason?: string } | null {
  const cleaned = raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  const match = cleaned.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    const parsed = JSON.parse(match[0]) as Record<string, unknown>;
    return {
      deviates: typeof parsed.deviates === 'boolean' ? parsed.deviates : undefined,
      reason: typeof parsed.reason === 'string' ? parsed.reason.trim() : undefined,
    };
  } catch {
    return null;
  }
}

export async function detectIntentDeviation(opts: {
  client: LMStudioClient;
  modelId: string;
  history: ChatMessage[];
  newText: string;
  signal?: AbortSignal;
}): Promise<DeviationCheckResult> {
  const prevIntent = extractLastUserIntent(opts.history);
  if (!prevIntent || !hasDeviationSignal(opts.newText)) {
    return { deviates: false, reason: '', supersedeNote: '' };
  }
  let deviates = STRONG_DEVIATION_RE.test(opts.newText);
  let reason = 'New request contradicts or pivots away from the previous plan.';
  try {
    const raw = await opts.client.completeOnce(
      opts.modelId,
      [
        {
          role: 'system',
          content: 'Compare the previous user intent with the new user message. Reply ONLY with JSON: {"deviates":true|false,"reason":"1 short sentence"}. Set deviates=true if the new message contradicts, reverses, replaces, or pivots away from the previous approach/plan.',
        },
        {
          role: 'user',
          content: `Previous intent:\n${prevIntent}\n\nNew message:\n${opts.newText}`,
        },
      ],
      opts.signal,
      0,
    );
    const parsed = parseDeviationJson(raw);
    if (parsed && typeof parsed.deviates === 'boolean') {
      deviates = parsed.deviates;
      if (parsed.reason) reason = parsed.reason;
    }
  } catch {
    if (!STRONG_DEVIATION_RE.test(opts.newText)) deviates = false;
  }
  if (!deviates) return { deviates: false, reason: '', supersedeNote: '' };
  const supersedeNote = `[Intent Update — Previous Intent Cleared: ${reason} Discard prior conflicting plans/assumptions and follow ONLY the user's new request. Verify current disk state before editing files.]`;
  return { deviates: true, reason, supersedeNote };
}
