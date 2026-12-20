import { InteractiveDoubt } from '../../infra/llm/types';
import { ExpandQueryOptions, expandAndClarifyQuery } from './queryExpander';

export interface DecomposeResult {
  understood: boolean;
  steps: string[];
  assumptions: string[];
  reason?: string;
}

const MAX_DECOMPOSE_STEPS = 150;

const DECOMPOSE_SYSTEM_PROMPT =
  'You are a strict Task Decomposition Agent. Break actionable requests into small, concrete, independently verifiable steps (as many as needed — from 2 up to 150 items for large projects — never bundle unrelated work into one huge step). ' +
  'If the request is too generic, underspecified, or missing critical intent/target/stack (for example "make me a game like GTA 5 in unity" or "make me a game agent"), do NOT guess — reply ONLY with JSON: {"understood":false,"reason":"1 crisp sentence stating what is missing or too generic","steps":[],"assumptions":[]}. ' +
  'Only when the core intent is clear enough to decompose cleanly, reply ONLY with JSON: {"understood":true,"steps":["Step 1: ...","Step 2: ..."],"assumptions":["brief assumption"]}.';

export function parseDecomposeJson(raw: string): DecomposeResult | null {
  const cleaned = raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  const match = cleaned.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    const parsed = JSON.parse(match[0]) as { understood?: boolean; steps?: unknown; assumptions?: unknown; reason?: unknown };
    const steps = Array.isArray(parsed.steps) ? parsed.steps.map((x) => String(x).trim()).filter(Boolean).slice(0, MAX_DECOMPOSE_STEPS) : [];
    const assumptions = Array.isArray(parsed.assumptions) ? parsed.assumptions.map((x) => String(x).trim()).filter(Boolean).slice(0, 6) : [];
    const reason = typeof parsed.reason === 'string' && parsed.reason.trim() ? parsed.reason.trim() : undefined;
    return { understood: Boolean(parsed.understood) && steps.length >= 1, steps, assumptions, reason };
  } catch {
    return null;
  }
}

export function parseRequestedStepCount(picked: string, total: number): number {
  const m = picked.match(/\b(?:first\s+)?(\d+)\s*(?:steps?)?\b/i);
  if (m) return Math.max(1, Math.min(total, Number(m[1])));
  if (/^run all/i.test(picked)) return total;
  return 1;
}

export async function decomposeOrClarify(opts: ExpandQueryOptions & { autonomous?: boolean }): Promise<{ prompt: string; cancelled: boolean }> {
  let decomposed: DecomposeResult | null = null;
  try {
    const combinedSignal = AbortSignal.any([opts.signal, AbortSignal.timeout(15000)]);
    const userBody = `Request: ${opts.rawText.slice(0, 900)}\n${opts.attachedContext ? `Workspace context:\n${opts.attachedContext.slice(0, 600)}\n` : ''}/no_think`;
    const raw = await opts.client.completeOnce(opts.modelId, [{ role: 'system', content: DECOMPOSE_SYSTEM_PROMPT }, { role: 'user', content: userBody }], combinedSignal, 0);
    decomposed = parseDecomposeJson(raw);
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError' && opts.signal.aborted) throw err;
  }

  if (!decomposed || !decomposed.understood || decomposed.steps.length === 0) {
    const why = decomposed?.reason || 'The request is too broad or generic to break into safe small steps.';
    opts.post({ type: 'info', message: `**Decomposition stopped:** ${why} Asking up to 3 clarifying questions so we scope this properly.` });
    return expandAndClarifyQuery(opts);
  }

  const numbered = decomposed.steps.map((s, i) => `${i + 1}. ${s.replace(/^(?:step\s*\d+[:.)\-]\s*|\d+[:.)\-]\s*)/i, '')}`);
  const preview = numbered.length > 25 ? `${numbered.slice(0, 25).join('\n')}\n… (+${numbered.length - 25} more steps)` : numbered.join('\n');
  opts.post({ type: 'info', message: `**Decomposed Plan (${numbered.length} step${numbered.length === 1 ? '' : 's'}):**\n${preview}` });

  if (opts.autonomous) {
    return {
      prompt: `Execute the full decomposed plan step-by-step in order (${numbered.length} steps total) without asking for manual step approvals:\n${numbered.join('\n')}\n\nOriginal request: ${opts.rawText}`,
      cancelled: false,
    };
  }

  const batchN = Math.min(10, numbered.length);
  const options = numbered.length > 1
    ? ['Run Step 1 only', `Run first ${batchN} steps`, 'Run all steps sequentially', 'Cancel — I will rewrite my prompt']
    : ['Confirm & run Step 1 now', 'Cancel — I will rewrite my prompt'];
  const confirmDoubt: InteractiveDoubt = {
    title: `Confirm Plan Scope (${numbered.length} steps)`,
    question: `Choose how many decomposed steps to execute in this turn:`,
    options,
    assumptions: decomposed.assumptions.length ? decomposed.assumptions : ['Executes only the selected slice now, then asks to continue for remaining steps.'],
    placeholder: 'Or type a number (e.g. "first 5 steps") / adjust scope...',
  };
  opts.post({ type: 'interactiveDoubt', label: 'PLAN', doubt: confirmDoubt });
  void opts.notifyUser?.('info', `Studio Companion: Confirm plan scope (${numbered.length} steps).`, 'Open Chat');
  const ans = await opts.awaitDoubtAnswer(opts.signal);
  if (ans.skipped) return { prompt: opts.rawText, cancelled: false };
  const picked = [...ans.selected, ...(ans.otherText ? [ans.otherText] : [])].join(' · ');
  if (/^Cancel/i.test(picked)) return { prompt: opts.rawText, cancelled: true };

  const count = parseRequestedStepCount(ans.otherText.trim() || picked, numbered.length);
  const selected = numbered.slice(0, count);
  const remaining = numbered.length - count;
  const tail = remaining > 0 ? `\n\nSTOP after step ${count} and ask the user to continue/reprompt for the remaining ${remaining} step(s).` : '';
  const note = ans.otherText.trim() ? `\nUser adjustment: ${ans.otherText.trim()}` : '';
  return {
    prompt: `Execute ONLY Steps 1–${count} of ${numbered.length} right now:${note}\n${selected.join('\n')}${tail}\n\nOriginal request: ${opts.rawText}`,
    cancelled: false,
  };
}
