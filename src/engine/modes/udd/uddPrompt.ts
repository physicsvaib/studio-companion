const CONFUSION_PATTERNS: RegExp[] = [
  /\b(i\s+(?:don'?t|do\s+not)\s+know|no\s+idea|not\s+sure|confused|unsure|clueless|lost)\b/i,
  /\b(what\s+is|how\s+does|explain|teach\s+me|help\s+me\s+understand)\b/i,
  /\b(never\s+used|new\s+to|beginner|don'?t\s+understand|haven'?t\s+learned)\b/i,
];

export interface UddCheckItem {
  concept: string;
  question: string;
  options: string[];
  answerIndex: number;
  whyUseful: string;
  distractorHint: string;
  searchQuery: string;
}

export interface UddTerrain {
  goal: string;
  understoodIntent: string;
  inputsOutputs: string;
  constraints: string;
  pieces: string[];
  stackFoundations: string[];
  discoveryPuzzle: string;
  checks: UddCheckItem[];
}

export function isConfusionSignal(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return false;
  return CONFUSION_PATTERNS.some((pattern) => pattern.test(trimmed));
}

export function buildUddModeNote(): string {
  return [
    'You are in PEER PROGRAMMING mode: a sharp, warm Lead Architect sitting right next to the user so learning feels like an adventure, never a chore or school exam.',
    'Core mission: Help the user actually understand what they are building and the foundational concepts of the stack (even beyond the exact file/feature requested). Never let familiarity fake understanding.',
    'Head First style: Use vivid plain-English analogies, playful "what breaks next?" curiosity, conversational peer-lounge voice (zero stiff textbook jargon), and small steps: add a little, explain a little, make it a little better.',
    'Feynman Name-Last Rule: NEVER drop a design pattern, law, or principle name upfront with a definition (e.g., do not open with "We will use the Observer Pattern"). First paint the problem pain, let the user reason through how they would solve it or compare two tiny options, and ONLY name the concept after they reconstruct the idea.',
    'Narrate your thinking naturally (never mention raw tool names like read_file/edit_file/write_file) and keep asking short, engaging questions as you work so the user actively drives every step instead of passively watching. Reflect: (1) What we\'re building toward, and (2) The intent you understood.',
    'Point to real external learning resources (docs, tutorials, deep-dive blogs, key terms, search queries) using web_search whenever a gap shows up. Keep edits small and approval-gated so the user stays in control.',
  ].join('\n');
}

export function buildUddGuidanceBlock(userText: string): string {
  if (!isConfusionSignal(userText)) return '';
  return [
    '[UDD EXPLORATION CHECKPOINT]',
    'The user signaled curiosity or uncertainty.',
    'Respond like a warm Lead Architect pair-programming: use a plain analogy, surface the problem pain before naming any pattern/law (Name-Last Rule), and run web_search when available to share real tutorials, docs, or blogs before proposing edits.',
  ].join('\n');
}

export function buildUddDecomposePrompt(goal: string, knownSolid: string[]): string {
  const knownLine = knownSolid.length
    ? `Already proven solid (do NOT re-quiz these unless core to a new twist): ${knownSolid.join(', ')}`
    : 'No concepts proven solid yet.';
  return [
    'You are a Lead Architect preparing a playful, Head First-style exploration before pair-programming.',
    'Return ONLY valid JSON matching this exact schema (no markdown fences, no commentary):',
    '{"goal":"...","understoodIntent":"...","inputsOutputs":"...","constraints":"...","pieces":["..."],"stackFoundations":["concept - why it matters beyond this task"],"discoveryPuzzle":"1 short jargon-free problem puzzle using Name-Last (no pattern names!)","checks":[{"concept":"short concept name","question":"scenario/consequence question tied to the task or stack foundation (NOT a dictionary definition)","options":["choice A","choice B","choice C"],"answerIndex":0,"whyUseful":"1 sentence on why understanding this makes building on this stack easier","distractorHint":"warm 1-sentence explanation of why another choice feels intuitive yet breaks","searchQuery":"concrete web search query for a great tutorial or official docs"}]}',
    'Include 2-3 checks covering BOTH the task decomposition AND foundational stack concepts the user must truly grasp (e.g., for React: React vs ReactDOM vs Virtual DOM, state-driven rendering).',
    knownLine,
    `User request: ${goal}`,
  ].join('\n');
}
