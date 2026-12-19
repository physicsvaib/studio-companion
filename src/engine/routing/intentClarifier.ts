import { LMStudioClient } from '../../infra/llm/client';
import { InteractiveDoubt } from '../../infra/llm/types';
import { needsIntentClarification, parseClarifyJson } from './intentClarifyRules';

export { needsIntentClarification };

const CLARIFY_SYSTEM_PROMPT =
  'Focus on ONE cohesive task at a time so we do not bundle unrelated work simultaneously. ' +
  'If the request is already a single cohesive task (including related init, setup, scaffolding, or cohesive steps that belong together), reply ONLY: {"clear":true}. ' +
  'Do NOT ask to split a cohesive task (like initializing a repo/project) into smaller components. ' +
  'Only when the user asked for multiple unrelated features simultaneously or the request is genuinely ambiguous, ' +
  'reply with JSON: {"clear":false,"question":"Which cohesive task should we focus on first?","options":["Option 1","Option 2","Option 3"]} (2-4 concrete task options).';

export async function buildIntentClarificationDoubt(opts: {
  client: LMStudioClient;
  modelId: string;
  rawText: string;
  attachedContext?: string;
  signal?: AbortSignal;
}): Promise<InteractiveDoubt | null> {
  if (!needsIntentClarification(opts.rawText, Boolean(opts.attachedContext))) return null;

  const fallback: InteractiveDoubt = {
    title: 'Confirm Task Focus',
    question: `To avoid mixing unrelated work at once, which cohesive task in "${opts.rawText.slice(0, 110)}" should we focus on first?`,
    options: [
      'Execute the core cohesive task end-to-end first',
      'Inspect workspace & propose a focused task plan first',
      'Scope strictly to the currently open file',
    ],
    assumptions: ['One-Task Focus: handle one cohesive task (and its directly related steps) per turn without mixing unrelated work.'],
    placeholder: 'Other (describe the focused task you want)...',
  };

  try {
    const timeoutSignal = AbortSignal.timeout(8000);
    const combinedSignal = opts.signal ? AbortSignal.any([opts.signal, timeoutSignal]) : timeoutSignal;
    const raw = await opts.client.completeOnce(
      opts.modelId,
      [
        { role: 'system', content: CLARIFY_SYSTEM_PROMPT },
        {
          role: 'user',
          content: `Request: ${opts.rawText.slice(0, 500)}\n${opts.attachedContext ? `Context:\n${opts.attachedContext.slice(0, 700)}` : ''}\n/no_think`,
        },
      ],
      combinedSignal,
      0
    );
    const parsed = parseClarifyJson(raw);
    if (parsed?.clear) return null;
    if (parsed && parsed.options && parsed.options.length >= 2) {
      return {
        title: 'Confirm Task Focus',
        question: parsed.question || fallback.question,
        options: parsed.options,
        assumptions: fallback.assumptions,
        placeholder: fallback.placeholder,
      };
    }
  } catch (err) {
    console.warn('[intentClarifier] fallback to deterministic options:', err);
  }
  return fallback;
}

export async function clarifyIntentIfNeeded(opts: {
  client: LMStudioClient;
  modelId: string;
  rawText: string;
  attachedContext: string;
  signal: AbortSignal;
  post: (msg: unknown) => void;
  notifyUser?: (level: 'info' | 'warn', msg: string, lbl?: string) => Promise<void>;
  awaitDoubtAnswer: (signal: AbortSignal) => Promise<{ skipped: boolean; selected: string[]; otherText: string }>;
}): Promise<string> {
  const doubt = await buildIntentClarificationDoubt({
    client: opts.client,
    modelId: opts.modelId,
    rawText: opts.rawText,
    attachedContext: opts.attachedContext,
    signal: opts.signal,
  });
  if (!doubt) return opts.rawText;

  opts.post({ type: 'interactiveDoubt', label: 'FOCUS', doubt });
  void opts.notifyUser?.('warn', 'Studio Companion: Confirm task focus in chat.', 'Open Chat');
  const ans = await opts.awaitDoubtAnswer(opts.signal);
  if (ans.skipped) return opts.rawText;

  const chosen = [...ans.selected, ...(ans.otherText ? [ans.otherText] : [])].filter(Boolean);
  if (chosen.length === 0) return opts.rawText;
  return `Work ONLY on this single confirmed feature/task (keep cohesive steps together, ignore unrelated features): ${chosen.join(' · ')}\n\nOriginal request context: ${opts.rawText}`;
}
