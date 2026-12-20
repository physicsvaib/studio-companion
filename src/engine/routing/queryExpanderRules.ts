export const MAX_CLARIFY_QUESTIONS = 3;

const BROAD_SCOPE_RE =
  /\b(?:like\s+(?:a\s+|an\s+)?[a-z0-9][a-z0-9\s]{1,28}|clone\s+of|game\s+agent|ai\s+agent|full\s+game|open\s+world|social\s+network|e-?commerce\s+platform|saas\s+(?:app|platform)|operating\s+system|entire\s+(?:app|game|system|platform)|full\s+stack)\b/i;

const UNDERSPEC_BUILD_RE =
  /^(?:please\s+|can\s+you\s+|could\s+you\s+|hey[,!\s]+)?(?:make|build|create|develop|design|generate|code)\s+(?:me\s+)?(?:a|an|the|some)?\s*[a-z0-9\s]{0,20}\b(?:game|app|application|website|site|bot|agent|platform|system|tool|dashboard|clone|engine|simulator|marketplace|portal|assistant)\b/i;

const CONCRETE_TARGET_RE =
  /(@\S+|[\/\\][\w.-]+|\b[a-zA-Z0-9_-]+\.(ts|js|tsx|jsx|py|rs|go|java|cpp|c|h|md|json|yaml|yml|toml|html|css|sh)\b|`[^`]+`)/i;

const SPECIFIC_DETAIL_RE =
  /\b(?:using\s+(?:react|vue|fastapi|django|flask|express|next|tailwind|sqlite|postgres)|with\s+(?:endpoints?|schema|routes?|auth|jwt|tests?|unit\s+tests?)|in\s+(?:same\s+directory|this\s+file|current\s+file))\b/i;

export function needsQueryExpansion(rawText: string, hasAttachments = false): boolean {
  const trimmed = rawText.trim();
  if (!trimmed || trimmed.startsWith('/') || hasAttachments) return false;
  if (CONCRETE_TARGET_RE.test(trimmed)) return false;
  if (BROAD_SCOPE_RE.test(trimmed)) return true;
  const words = trimmed.split(/\s+/).filter(Boolean);
  if (words.length <= 12 && UNDERSPEC_BUILD_RE.test(trimmed) && !SPECIFIC_DETAIL_RE.test(trimmed)) return true;
  return false;
}

export interface ExpansionParseResult {
  clear: boolean;
  expandedPrompt?: string;
  assumptions: string[];
  question?: string;
  options: string[];
}

export function parseExpansionJson(raw: string): ExpansionParseResult | null {
  const cleaned = raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  const match = cleaned.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    const parsed = JSON.parse(match[0]) as {
      clear?: boolean;
      expandedPrompt?: unknown;
      assumptions?: unknown;
      question?: unknown;
      options?: unknown;
    };
    const assumptions = Array.isArray(parsed.assumptions)
      ? parsed.assumptions.map((x) => String(x).trim()).filter(Boolean).slice(0, 6)
      : [];
    const options = Array.isArray(parsed.options)
      ? parsed.options.map((x) => String(x).trim()).filter(Boolean).slice(0, 4)
      : [];
    const expandedPrompt = typeof parsed.expandedPrompt === 'string' && parsed.expandedPrompt.trim() ? parsed.expandedPrompt.trim() : undefined;
    const question = typeof parsed.question === 'string' && parsed.question.trim() ? parsed.question.trim() : undefined;
    return {
      clear: Boolean(parsed.clear) && Boolean(expandedPrompt),
      expandedPrompt,
      assumptions,
      question,
      options,
    };
  } catch {
    return null;
  }
}
