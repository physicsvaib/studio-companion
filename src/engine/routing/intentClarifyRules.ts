const VAGUE_BROAD_RE =
  /\b(and\s+also|plus\s+also|as\s+well\s+as|multiple\s+features|all\s+features|everything|whole\s+app|entire\s+app|full\s+app|all\s+of\s+them|full\s+stack|end\s+to\s+end|entire|rebuild|redesign|overhaul|mvp)\b/i;
const COHESIVE_TASK_RE =
  /\b(init|initalize|initialize|initialise|bootstrap|scaffold|git\s+repo|cargo\s+init|npm\s+init|setup|configure|install|run|test|build|lint|format|commit|push|export|do\s+it|do\s+that|go\s+ahead)\b/i;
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
  if (COHESIVE_TASK_RE.test(trimmed)) return false;

  const words = trimmed.split(/\s+/).filter(Boolean);
  return words.length <= 3 && !hasAttachments && !CONCRETE_TARGET_RE.test(trimmed);
}

export function parseClarifyJson(raw: string): { clear: boolean; question?: string; options?: string[] } | null {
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
