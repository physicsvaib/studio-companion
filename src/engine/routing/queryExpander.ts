import { LMStudioClient } from '../../infra/llm/client';
import { InteractiveDoubt } from '../../infra/llm/types';
import { MAX_CLARIFY_QUESTIONS, parseExpansionJson } from './queryExpanderRules';

export interface ExpandQueryOptions {
  client: LMStudioClient; modelId: string; rawText: string; attachedContext: string; signal: AbortSignal;
  post: (msg: unknown) => void; notifyUser?: (level: 'info' | 'warn', msg: string, lbl?: string) => Promise<void>;
  awaitDoubtAnswer: (signal: AbortSignal) => Promise<{ skipped: boolean; selected: string[]; otherText: string }>;
}

const EXPAND_SYSTEM_PROMPT =
  'You expand vague or massive software requests into a small, clear, actionable first-milestone prompt. ' +
  'First decide if the user intent and minimal MVP scope are genuinely clear. ' +
  'If NOT clear yet, reply ONLY with JSON: {"clear":false,"question":"1 focused clarifying question","options":["Option A","Option B","Option C"],"assumptions":["brief assumption"]}. ' +
  'If clear (or after user answers make it clear), reply ONLY with JSON: {"clear":true,"expandedPrompt":"concrete scoped prompt for the coding agent","assumptions":["assumption 1","assumption 2"]}. ' +
  'Always minimize scope to a realistic first deliverable instead of an entire massive product.';

const formatAnswers = (qa: Array<{ q: string; a: string }>): string => qa.map((item, i) => `Q${i + 1}: ${item.q}\nA${i + 1}: ${item.a}`).join('\n');

export async function expandAndClarifyQuery(opts: ExpandQueryOptions): Promise<{ prompt: string; cancelled: boolean }> {
  const qa: Array<{ q: string; a: string }> = [];
  let expandedPrompt = '', assumptions: string[] = [];

  for (let round = 0; round <= MAX_CLARIFY_QUESTIONS; round++) {
    const canAskMore = round < MAX_CLARIFY_QUESTIONS;
    const combinedSignal = AbortSignal.any([opts.signal, AbortSignal.timeout(12000)]);
    let parsed = null;
    try {
      const userBody = `Request: ${opts.rawText.slice(0, 600)}\n${qa.length ? `Clarifications so far:\n${formatAnswers(qa)}\n` : ''}${opts.attachedContext ? `Context:\n${opts.attachedContext.slice(0, 600)}\n` : ''}${canAskMore ? '' : 'Final check: decide if intent is clear now. If still unclear, keep clear:false.'}\n/no_think`;
      const raw = await opts.client.completeOnce(opts.modelId, [{ role: 'system', content: EXPAND_SYSTEM_PROMPT }, { role: 'user', content: userBody }], combinedSignal, 0);
      parsed = parseExpansionJson(raw);
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError' && opts.signal.aborted) throw err;
      return { prompt: opts.rawText, cancelled: false };
    }

    if (parsed?.clear && parsed.expandedPrompt) { expandedPrompt = parsed.expandedPrompt; assumptions = parsed.assumptions; break; }
    if (!canAskMore) {
      opts.post({ type: 'info', message: `Intent is still unclear after **${MAX_CLARIFY_QUESTIONS} clarifying questions**. Please rewrite your prompt with the specific goal, tech stack, and small first milestone you want so I can start right away.` });
      return { prompt: opts.rawText, cancelled: true };
    }

    const question = parsed?.question || 'Which concrete first version should we build?';
    const options = parsed?.options && parsed.options.length >= 2 ? parsed.options : ['Minimal working prototype (core loop only)', 'Architecture & step-by-step plan first', 'Specify exact stack & features'];
    const doubt: InteractiveDoubt = {
      title: `Clarify Intent (${round + 1}/${MAX_CLARIFY_QUESTIONS})`, question, options,
      assumptions: parsed?.assumptions?.length ? parsed.assumptions : ['Goal: narrow a broad request into a small, verifiable first task.'],
      placeholder: 'Type your answer...',
    };
    opts.post({ type: 'interactiveDoubt', label: `CLARIFY ${round + 1}/${MAX_CLARIFY_QUESTIONS}`, doubt });
    void opts.notifyUser?.('info', `Studio Companion: Clarify intent (${round + 1}/${MAX_CLARIFY_QUESTIONS}).`, 'Open Chat');
    const ans = await opts.awaitDoubtAnswer(opts.signal);
    if (ans.skipped) return { prompt: opts.rawText, cancelled: false };
    const chosen = [...ans.selected, ...(ans.otherText ? [ans.otherText] : [])].filter(Boolean).join(' · ');
    if (!chosen) return { prompt: opts.rawText, cancelled: false };
    qa.push({ q: question, a: chosen });
  }

  if (!expandedPrompt) return { prompt: opts.rawText, cancelled: true };
  const confirmDoubt: InteractiveDoubt = {
    title: 'Confirm Expanded Scope', question: expandedPrompt,
    options: ['Confirm & proceed with this scoped plan', 'Shrink to smallest possible MVP first', 'Cancel — I will rewrite my prompt'],
    assumptions: assumptions.length ? assumptions : ['Assumed a focused first milestone based on your answers.'],
    placeholder: 'Adjust scope or add a constraint...',
  };
  opts.post({ type: 'interactiveDoubt', label: 'SCOPE', doubt: confirmDoubt });
  void opts.notifyUser?.('warn', 'Studio Companion: Confirm expanded scope in chat.', 'Open Chat');
  const confirm = await opts.awaitDoubtAnswer(opts.signal);
  if (confirm.skipped) return { prompt: opts.rawText, cancelled: false };
  const picked = [...confirm.selected, ...(confirm.otherText ? [confirm.otherText] : [])].join(' · ');
  if (/^Cancel/i.test(picked)) return { prompt: opts.rawText, cancelled: true };
  if (/^Shrink/i.test(picked)) return { prompt: `Build ONLY the smallest possible MVP first for: ${expandedPrompt}\nAssumptions: ${assumptions.join('; ')}`, cancelled: false };
  const extraNote = confirm.otherText.trim() ? `\nUser adjustment: ${confirm.otherText.trim()}` : '';
  return { prompt: `${expandedPrompt}\n\nConfirmed assumptions:\n${assumptions.map((a) => `- ${a}`).join('\n')}${extraNote}\n\nOriginal request: ${opts.rawText}`, cancelled: false };
}
