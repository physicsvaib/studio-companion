import { needsQueryExpansion } from './queryExpanderRules';

export type UserIntent = 'conversational' | 'qa_inspect' | 'task';

export interface PreprocessResult {
  intent: UserIntent;
  reason: string;
  useTools: boolean;
  readOnlyTools: boolean;
  skipMethodologyDiscovery: boolean;
  skipExpressPlanner: boolean;
  skipTargetFolderPrompt: boolean;
  needsExpansion?: boolean;
  temperatureOverride?: number;
  maxTokensOverride?: number;
}

const GREETING_RE =
  /^(hi|hello|hey|hiya|yo|sup|hola|namaste|good\s+(morning|afternoon|evening|night)|thanks|thank\s+you|thx|ok|okay|cool|great|nice|awesome|got\s+it|sounds\s+good|bye|goodbye|how\s+are\s+you|who\s+are\s+you|what\s+can\s+you\s+do|whats\s+up|what's\s+up|hey\s+whats\s+up|hey\s+what's\s+up|lol|haha)[!?.]*$/i;

const TASK_VERB_RE =
  /\b(create|build|make|implement|write|add|update|edit|modify|change|fix|solve|patch|refactor|rewrite|delete|remove|rename|move|setup|set\s+up|init|initialize|initalize|initialise|install|migrate|generate|scaffold|convert|optimize|run|execute|test|debug|commit|push|deploy|style|design|wire|integrate|continue|resume|finish|complete|try|proceed|add\s+tests|write\s+tests)\b/i;

const QUESTION_START_RE =
  /^(what|why|how|where|when|which|who|can\s+you\s+explain|explain|tell\s+me|clarify|summarize|describe|is\s+there|are\s+there|does|do\s+we|did|check|inspect|verify|status|progress|show|list|read|find|search)\b/i;

const GUIDANCE_OR_ADVICE_RE =
  /(?:^(?:can\s+you\s+|could\s+you\s+|please\s+)?(?:give\s+(?:me\s+)?guidance|guide\s+me|advise\s+me|help\s+me\s+(?:understand|decide|choose|figure\s+out)|suggest|recommend|explain\s+how)\b|\b(?:need\s+guidance|some\s+guidance|for\s+guidance|any\s+(?:guidance|advice|suggestions|recommendations)|what\s+should\s+(?:i|we)|how\s+(?:should|would|could|do|can)\s+(?:i|we)|which\s+(?:approach|option|way|tool|mode)|should\s+(?:i|we)\b|is\s+it\s+better\s+to|pros\s+and\s+cons)\b|^(?:how\s+(?:do|can|to|should|would|could)\b|what\s+(?:is|are|was|were|have\s+we|did\s+we)\b|why\s+(?:does|is|did|are|do|would)\b|where\s+(?:is|are|can|do)\b))/i;

const EXPLICIT_ACTION_OVERRIDE_RE =
  /(?:^(?:now\s+|ok(?:ay)?[,\s]+|please\s+)?(?:go\s+ahead\s+and\s+|just\s+)?(?:create|build|implement|write|edit|modify|fix|refactor|delete|remove|run|execute|deploy)\b|\b(?:do\s+(?:it|that|this)|just\s+do|go\s+ahead|cargo\s+init|git\s+init|npm\s+init)\b)/i;

const WORKSPACE_REF_RE =
  /((?:^|\s)@(?:problems|diff|terminal|[\w./-]+\.[a-z0-9]+)\b|(?:^|\s)\.?\.?[\/\\][\w.-]+|[\w.-]+\/[\w.-]+|\b[a-zA-Z0-9_-]+\.(ts|js|tsx|jsx|py|rs|go|java|cpp|c|h|md|json|yaml|yml|toml|html|css|sh)\b|\b(this\s+file|active\s+file|this\s+project|the\s+project|this\s+repo|workspace|codebase|scratch\s*pad|scratch_pad|project_pad|work_log|completed|harness|pipeline|function|class|module|error|stack\s*trace|logs?|files?|game|app|rust|cargo|build|tests?)\b)/i;

const CONVERSATIONAL_RES = (reason: string): PreprocessResult => ({
  intent: 'conversational', reason, useTools: false, readOnlyTools: true,
  skipMethodologyDiscovery: true, skipExpressPlanner: true, skipTargetFolderPrompt: true,
  temperatureOverride: 0.2, maxTokensOverride: 512,
});

export function classifyUserIntent(rawText: string, hasAttachments = false): PreprocessResult {
  const normalized = rawText.trim().replace(/\s+/g, ' ');
  const stripped = normalized.replace(/^(?:hey|hi|hello|yo|ok(?:ay)?|so|well|please|btw)[,!\s]+/i, '');

  if (!normalized || GREETING_RE.test(normalized)) {
    return CONVERSATIONAL_RES('Greeting or simple conversational message');
  }

  const hasTaskVerb = TASK_VERB_RE.test(normalized);
  const hasWorkspaceRef = hasAttachments || WORKSPACE_REF_RE.test(normalized);
  const hasExplicitAction = EXPLICIT_ACTION_OVERRIDE_RE.test(stripped);
  const wantsWebSearch = /\b(?:check|search|look\s*up|find|verify)\s+(?:it\s+)?(?:online|on\s+the\s+web|the\s+web|web)\b|\b(?:search|browse|google)\s+(?:for|about)\b/i.test(stripped);
  const isQuestion = (QUESTION_START_RE.test(stripped) || normalized.endsWith('?')) && !hasExplicitAction;
  const isProjectQaQuestion = /(?:^|[.?!]\s+)(?:how\s+(?:do\s+i|can\s+i|to|do\s+we)\s+(?:run|start|test|use|build|launch|install)\b|what\s+(?:have\s+we|did\s+we|was)\s+(?:done|built|created|made|completed)\b)/i.test(stripped);
  const isGuidanceOrAdvice = (GUIDANCE_OR_ADVICE_RE.test(stripped) || /\b(?:guide\s+me|how\s+to\s+run)\b/i.test(stripped)) && !EXPLICIT_ACTION_OVERRIDE_RE.test(stripped);
  const isHowToQuestion = /^(how\s+(do|can|to)\b|what\s+is\b|why\s+(does|is)\b|explain\b)/i.test(stripped) && !hasWorkspaceRef && !isProjectQaQuestion;

  if (wantsWebSearch && !hasExplicitAction) {
    return { intent: 'qa_inspect', reason: 'Online search requested (read-only web tools)', useTools: true, readOnlyTools: true, skipMethodologyDiscovery: true, skipExpressPlanner: true, skipTargetFolderPrompt: true, temperatureOverride: 0.15 };
  }
  if (!hasTaskVerb && !hasWorkspaceRef && !isQuestion && !isGuidanceOrAdvice && normalized.length < 160) {
    return CONVERSATIONAL_RES('Short conversational or small-talk message');
  }
  if (isHowToQuestion && !hasAttachments) {
    return { intent: 'qa_inspect', reason: 'General coding question (no workspace tools needed)', useTools: false, readOnlyTools: true, skipMethodologyDiscovery: true, skipExpressPlanner: true, skipTargetFolderPrompt: true, temperatureOverride: 0.2, maxTokensOverride: 1024 };
  }
  if (!hasExplicitAction && (isProjectQaQuestion || isGuidanceOrAdvice || (isQuestion && !hasTaskVerb))) {
    return {
      intent: 'qa_inspect',
      reason: isGuidanceOrAdvice ? 'Guidance, advice, or how-to question (read-only)' : 'Question or status check about code/workspace (read-only)',
      useTools: hasWorkspaceRef || isProjectQaQuestion,
      readOnlyTools: true,
      skipMethodologyDiscovery: true,
      skipExpressPlanner: true,
      skipTargetFolderPrompt: !hasWorkspaceRef && !isProjectQaQuestion,
      temperatureOverride: 0.15,
    };
  }
  return {
    intent: 'task',
    reason: 'Actionable coding or workspace task',
    useTools: true,
    readOnlyTools: false,
    skipMethodologyDiscovery: false,
    skipExpressPlanner: false,
    skipTargetFolderPrompt: false,
    needsExpansion: needsQueryExpansion(normalized, hasAttachments),
  };
}
