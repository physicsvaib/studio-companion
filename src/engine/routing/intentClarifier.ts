import { LMStudioClient } from '../../infra/llm/client';
import { InteractiveDoubt } from '../../infra/llm/types';

const VAGUE_BROAD_RE =
  /\b(and\s+also|plus\s+also|as\s+well\s+as|multiple\s+features|all\s+features|everything|whole\s+app|entire\s+app|full\s+app|all\s+of\s+them|full\s+stack|end\s+to\s+end|entire|rebuild|redesign|overhaul|mvp)\b/i;
const MULTI_JOIN_RE = /\b(?:and|also|plus)\b|[,;]/i;
const ACTION_OR_FEATURE_RE =
  /\b(add|build|create|implement|fix|update|refactor|wire|setup|write|remove|migrate|auth|login|signup|dashboard|api|database|db|ui|tests?|pipeline|harness|crud|search|filter|export|import)\b/i;
const CONCRETE_TARGET_RE =
  /(@\S+|[\/\\][\w.-]+|\b[a-zA-Z0-9_-]+\.(ts|js|tsx|jsx|py|rs|go|java|cpp|c|h|md|json|yaml|yml|toml|html|css|sh)\b|`[^`]+`)/i;

export function needsIntentClarification(rawText: string, hasAttachments = false): boolean {
  const trimmed = rawText.trim();
  if (!trimmed || trimmed.startsWith('/')) return false;
  if (VAGUE_BROAD_RE.test(trimmed)) return true;

  const clauses = trimmed.split(MULTI_JOIN_RE).map((s) => s.trim()).filter((s) => s.length > 4);
  const featureClauses = clauses.filter((c) => ACTION_OR_FEATURE_RE.test(c));
  if (featureClauses.length >= 2 || clauses.length >= 3) return true;

  const words = trimmed.split(/\s+/).filter(Boolean);
  if (words.length <= 8 && !hasAttachments && !CONCRETE_TARGET_RE.test(trimmed)) return true;
  return false;
}

function parseClarifyJson(raw: string): { clear: boolean; question?: string; options?: string[] } | null {
  const cleaned = raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  const match = cleaned.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    const parsed = JSON.parse(match[0]) as { clear?: boolean; question?: string; options?: unknown };
    const options = Array.isArray(parsed.options)
      ? parsed.options.map((x) => String(x).trim()).filter(Boolean).slice(0, 4)
      : [];
    return {
      clear: Boolean(parsed.clear) && options.length === 0,
      question: typeof parsed.question === 'string' ? parsed.question.trim() : undefined,
      options,
    };
  } catch {
    return null;
  }
}

export async function buildIntentClarificationDoubt(opts: {
  client: LMStudioClient;
  modelId: string;
  rawText: string;
  attachedContext?: string;
  signal?: AbortSignal;
}): Promise<InteractiveDoubt | null> {
  if (!needsIntentClarification(opts.rawText, Boolean(opts.attachedContext))) return null;

  const fallback: InteractiveDoubt = {
    title: 'Define Exact Single Feature',
    question: `Context is limited—we must work on ONE clear feature at a time. Which exact slice of "${opts.rawText.slice(0, 110)}" should we do first?`,
    options: [
      'Implement only the smallest core working slice first',
      'Only inspect & propose a 1-feature breakdown first',
      'Scope strictly to the currently open file',
    ],
    assumptions: ['One-Feature Rule: only one small, well-defined feature is executed per turn to prevent context dilution.'],
    placeholder: 'Other (define the exact single feature, file, and behavior you want)...',
  };

  try {
    const timeoutSignal = AbortSignal.timeout(8000);
    const combinedSignal = opts.signal ? AbortSignal.any([opts.signal, timeoutSignal]) : timeoutSignal;
    const raw = await opts.client.completeOnce(
      opts.modelId,
      [
        {
          role: 'system',
          content:
            'Context limit is real: we can ONLY work on ONE small, crystal-clear feature at a time. ' +
            'Unless the user request is already scoped to ONE unambiguous, small change (a single file/function/bug), ' +
            'ALWAYS reply with JSON: {"clear":false,"question":"Which ONE specific feature/slice should we work on first?","options":["Option 1","Option 2","Option 3"]} (2-4 concrete single-feature options). ' +
            'Only if it is already 100% clear and single-feature, reply ONLY: {"clear":true}.',
        },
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
        title: 'Define Exact Single Feature',
        question: parsed.question || fallback.question,
        options: parsed.options,
        assumptions: fallback.assumptions,
        placeholder: fallback.placeholder,
      };
    }
  } catch {
    // Fall back to deterministic options when model times out or returns non-JSON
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
  void opts.notifyUser?.('warn', 'Studio Companion: Confirm single feature focus in chat.', 'Open Chat');
  const ans = await opts.awaitDoubtAnswer(opts.signal);
  if (ans.skipped) return opts.rawText;

  const chosen = [...ans.selected, ...(ans.otherText ? [ans.otherText] : [])].filter(Boolean);
  if (chosen.length === 0) return opts.rawText;
  return `Work ONLY on this single confirmed feature (ignore other unrequested features to preserve context): ${chosen.join(' · ')}\n\nOriginal request context: ${opts.rawText}`;
}
