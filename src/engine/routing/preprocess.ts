export type UserIntent = 'conversational' | 'qa_inspect' | 'task';

export interface PreprocessResult {
  intent: UserIntent;
  reason: string;
  useTools: boolean;
  readOnlyTools: boolean;
  skipMethodologyDiscovery: boolean;
  skipExpressPlanner: boolean;
  skipTargetFolderPrompt: boolean;
  temperatureOverride?: number;
  maxTokensOverride?: number;
}

const GREETING_RE =
  /^(hi|hello|hey|hiya|yo|sup|hola|namaste|good\s+(morning|afternoon|evening|night)|thanks|thank\s+you|thx|ok|okay|cool|great|nice|awesome|got\s+it|sounds\s+good|bye|goodbye|how\s+are\s+you|who\s+are\s+you|what\s+can\s+you\s+do|whats\s+up|what's\s+up|hey\s+whats\s+up|hey\s+what's\s+up|lol|haha)[!?.]*$/i;

const TASK_VERB_RE =
  /\b(create|build|make|implement|write|add|update|edit|modify|change|fix|solve|patch|refactor|rewrite|delete|remove|rename|move|setup|set\s+up|init|initialize|install|migrate|generate|scaffold|convert|optimize|run|execute|test|debug|commit|push|deploy|style|design|wire|integrate|continue|resume|finish|complete|try|proceed|check|inspect|verify|read|open|list|find|search|grep|add\s+tests|write\s+tests)\b/i;

const QUESTION_START_RE =
  /^(what|why|how|where|when|which|who|can\s+you\s+explain|explain|tell\s+me|clarify|summarize|describe|is\s+there|are\s+there|does|do\s+we|did|check|inspect|verify|status|progress)\b/i;

const WORKSPACE_REF_RE =
  /((?:^|\s)@(?:problems|diff|terminal|[\w./-]+\.[a-z0-9]+)\b|(?:^|\s)\.?\.?[\/\\][\w.-]+|[\w.-]+\/[\w.-]+|\b[a-zA-Z0-9_-]+\.(ts|js|tsx|jsx|py|rs|go|java|cpp|c|h|md|json|yaml|yml|toml|html|css|sh)\b|\b(this\s+file|active\s+file|this\s+project|the\s+project|this\s+repo|workspace|codebase|scratch\s*pad|scratch_pad|project_pad|work_log|function|class|module|error|stack\s*trace|logs?|files?|game|app|rust|cargo|build|tests?)\b)/i;

const CONVERSATIONAL_RES = (reason: string): PreprocessResult => ({
  intent: 'conversational',
  reason,
  useTools: false,
  readOnlyTools: true,
  skipMethodologyDiscovery: true,
  skipExpressPlanner: true,
  skipTargetFolderPrompt: true,
  temperatureOverride: 0.2,
  maxTokensOverride: 512,
});

export function classifyUserIntent(rawText: string, hasAttachments = false): PreprocessResult {
  const normalized = rawText.trim().replace(/\s+/g, ' ');

  if (!normalized || GREETING_RE.test(normalized)) {
    return CONVERSATIONAL_RES('Greeting or simple conversational message');
  }

  const hasTaskVerb = TASK_VERB_RE.test(normalized);
  const hasWorkspaceRef = hasAttachments || WORKSPACE_REF_RE.test(normalized);
  const isQuestion = QUESTION_START_RE.test(normalized) || normalized.endsWith('?');
  const isHowToQuestion = /^(how\s+(do|can|to)\b|what\s+is\b|why\s+(does|is)\b|explain\b)/i.test(normalized) && !hasWorkspaceRef;

  if (!hasTaskVerb && !hasWorkspaceRef && !isQuestion && normalized.length < 160) {
    return CONVERSATIONAL_RES('Short conversational or small-talk message');
  }

  if (isHowToQuestion && !hasAttachments) {
    return {
      intent: 'qa_inspect',
      reason: 'General coding question (no workspace tools needed)',
      useTools: false,
      readOnlyTools: true,
      skipMethodologyDiscovery: true,
      skipExpressPlanner: true,
      skipTargetFolderPrompt: true,
      temperatureOverride: 0.2,
      maxTokensOverride: 1024,
    };
  }

  if (isQuestion && !hasTaskVerb) {
    return {
      intent: 'qa_inspect',
      reason: 'Question or status check about code/workspace (read-only)',
      useTools: hasWorkspaceRef,
      readOnlyTools: true,
      skipMethodologyDiscovery: true,
      skipExpressPlanner: true,
      skipTargetFolderPrompt: !hasWorkspaceRef,
      temperatureOverride: 0.1,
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
  };
}
