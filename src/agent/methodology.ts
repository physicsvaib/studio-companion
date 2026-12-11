import { LMStudioClient } from '../lmstudio/client';
import { ChatMessage, InteractiveDoubt, MethodologyMode } from '../lmstudio/types';
import { getWorkspaceSummary } from './context';
import { writeScratchFile } from './scratchpad';

export function getMethodologyLabel(methodology: MethodologyMode): string {
  switch (methodology) {
    case 'tdd':
      return 'TDD';
    case 'bdd':
      return 'BDD';
    case 'ddd':
      return 'DDD';
    case 'hdd':
      return 'HDD';
    default:
      return 'Standard';
  }
}

export function getMethodologyPromptNote(methodology: MethodologyMode): string {
  switch (methodology) {
    case 'tdd':
      return [
        'METHODOLOGY: TDD (Test-Driven Development).',
        '- Follow Red -> Green -> Refactor strictly.',
        '- Write or update failing unit/edge-case tests FIRST before writing implementation code.',
        '- Run the project test command via run_command after edits to verify tests fail first (Red) and then pass (Green).',
        '- Keep changes small and aligned with the user-selected test cases.',
      ].join('\n');
    case 'bdd':
      return [
        'METHODOLOGY: BDD (Behavior-Driven Development).',
        '- Work from concrete Given / When / Then user scenarios.',
        '- Write or update behavior/integration specs first, then implement the feature to satisfy each scenario.',
        '- Run the project test/spec command via run_command after edits to verify all scenarios pass.',
      ].join('\n');
    case 'ddd':
      return [
        'METHODOLOGY: DDD (Domain-Driven Design).',
        '- Honor the Ubiquitous Language, Bounded Contexts, Entities, Value Objects, and Aggregates.',
        '- Keep pure domain logic separate from framework/UI/infrastructure adapters.',
        '- Clarify business invariants with the user rather than guessing domain rules.',
      ].join('\n');
    case 'hdd':
      return [
        'METHODOLOGY: HDD (Human-Driven Development).',
        '- Treat the human as the primary driver and architect.',
        '- Propose small, clear increments, explain trade-offs and doubts, and ask for human confirmation before making broad architectural leaps.',
      ].join('\n');
    default:
      return '';
  }
}

export async function runMethodologyDiscovery(
  client: LMStudioClient,
  modelId: string,
  methodology: MethodologyMode,
  userPrompt: string,
  attachedContext: string,
  signal: AbortSignal,
  onStatus: (status: string, phase?: string) => void
): Promise<InteractiveDoubt | null> {
  if (methodology === 'standard') return null;

  const label = getMethodologyLabel(methodology);
  onStatus(`Preparing ${label} discovery questions...`, label);

  const guidanceByMode: Record<Exclude<MethodologyMode, 'standard'>, string> = {
    tdd: 'Ask the user which test cases and edge cases should be covered next (and confirm test framework/command assumptions).',
    bdd: 'Ask the user which Given/When/Then behavioral scenarios and edge cases should be covered next.',
    ddd: 'Ask the user about core domain entities, invariants, bounded contexts, and ubiquitous language terms.',
    hdd: 'Present the key architectural/design decision and trade-offs so the human can steer the next step.',
  };

  const messages: ChatMessage[] = [
    {
      role: 'system',
      content: [
        `You are a ${label} discovery assistant for Studio Companion.`,
        guidanceByMode[methodology],
        'Keep everything ultra-concise to save context.',
        'Return ONLY valid JSON (no <think> tags, no markdown fences) with this exact schema:',
        '{',
        '  "title": "Short 3-6 word title",',
        '  "question": "1-2 concise sentences asking the user for input/cases",',
        '  "options": ["Option 1", "Option 2", "Option 3", "Option 4"],',
        '  "assumptions": ["Assumption 1", "Assumption 2"],',
        '  "placeholder": "Add custom cases, constraints, or notes..."',
        '}',
      ].join('\n'),
    },
    {
      role: 'user',
      content: [
        `User Request: ${userPrompt}`,
        getWorkspaceSummary(),
        attachedContext ? `Attached Context (excerpt):\n${attachedContext.slice(0, 2500)}` : '',
      ]
        .filter(Boolean)
        .join('\n\n'),
    },
  ];

  try {
    const raw = await client.completeOnce(modelId, messages, signal);
    return parseDoubtJson(raw, methodology);
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') throw err;
    return defaultDoubtFor(methodology);
  }
}

export async function saveDiscoveryToScratchpad(
  methodology: MethodologyMode,
  doubt: InteractiveDoubt,
  answer: { skipped: boolean; selected: string[]; otherText: string }
): Promise<string> {
  const lines: string[] = [
    `# ${getMethodologyLabel(methodology)} Alignment`,
    '',
    '## Assumptions Taken In',
    ...(doubt.assumptions.length ? doubt.assumptions.map((a) => `- ${a}`) : ['- Standard workspace defaults']),
    '',
    `## Question: ${doubt.question}`,
  ];

  if (answer.skipped) {
    lines.push('- User skipped interactive selection (proceed with stated assumptions).');
  } else {
    if (answer.selected.length > 0) {
      lines.push('### Selected Cases / Choices');
      for (const s of answer.selected) lines.push(`- ${s}`);
    }
    if (answer.otherText.trim()) {
      lines.push('### Additional User Input');
      lines.push(`- ${answer.otherText.trim()}`);
    }
  }

  const formatted = lines.join('\n') + '\n';

  try {
    await writeScratchFile('user_given_context.md', formatted);
    if (methodology === 'tdd') {
      await writeScratchFile('test_cases.md', formatted);
    } else if (methodology === 'bdd') {
      await writeScratchFile('bdd_scenarios.md', formatted);
    } else if (methodology === 'ddd') {
      await writeScratchFile('domain_model.md', formatted);
    }
  } catch {
    // Non-fatal if no workspace folder is open
  }

  return formatted;
}

function parseDoubtJson(raw: string, methodology: Exclude<MethodologyMode, 'standard'>): InteractiveDoubt {
  const withoutThink = raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  const unfenced = withoutThink.replace(/^```(?:json)?\s*/i, '').replace(/```$/i, '').trim();
  const match = unfenced.match(/\{[\s\S]*\}/);
  const candidate = match ? match[0] : unfenced;

  try {
    const obj = JSON.parse(candidate) as Partial<InteractiveDoubt>;
    const fallback = defaultDoubtFor(methodology);
    const options = Array.isArray(obj.options)
      ? obj.options.map(String).map((s) => s.trim()).filter(Boolean).slice(0, 5)
      : fallback.options;
    const assumptions = Array.isArray(obj.assumptions)
      ? obj.assumptions.map(String).map((s) => s.trim()).filter(Boolean).slice(0, 5)
      : fallback.assumptions;

    return {
      title: typeof obj.title === 'string' && obj.title.trim() ? obj.title.trim() : fallback.title,
      question:
        typeof obj.question === 'string' && obj.question.trim() ? obj.question.trim() : fallback.question,
      options: options.length >= 2 ? options : fallback.options,
      assumptions,
      placeholder:
        typeof obj.placeholder === 'string' && obj.placeholder.trim()
          ? obj.placeholder.trim()
          : fallback.placeholder,
    };
  } catch {
    return defaultDoubtFor(methodology);
  }
}

function defaultDoubtFor(methodology: Exclude<MethodologyMode, 'standard'>): InteractiveDoubt {
  switch (methodology) {
    case 'tdd':
      return {
        title: 'TDD: Select Test Cases',
        question: 'Which test cases and edge cases should we cover next before implementing?',
        options: [
          'Happy path & expected return values',
          'Null / empty / invalid inputs',
          'Boundary values & error handling',
          'Integration with existing modules',
        ],
        assumptions: ['Write failing tests first (Red), then minimal implementation (Green)'],
        placeholder: 'Add specific edge cases or test command (e.g. npm test)...',
      };
    case 'bdd':
      return {
        title: 'BDD: Confirm Scenarios',
        question: 'Which Given / When / Then scenarios should be covered next?',
        options: [
          'Primary user workflow (happy path)',
          'Validation & error feedback scenario',
          'Permission / state transition scenario',
          'Edge-case / fallback behavior',
        ],
        assumptions: ['Specs will be written as Given/When/Then scenarios and verified via test runner'],
        placeholder: 'Describe a custom Given/When/Then scenario...',
      };
    case 'ddd':
      return {
        title: 'DDD: Domain Boundaries & Rules',
        question: 'Which domain boundaries or invariants should we lock in first?',
        options: [
          'Core Entities & Value Objects',
          'Aggregate boundaries & invariants',
          'Domain Services & Ubiquitous Language',
          'Repository / Infrastructure interfaces',
        ],
        assumptions: ['Keep pure domain logic decoupled from framework and I/O layers'],
        placeholder: 'Clarify domain terms, invariants, or bounded context...',
      };
    case 'hdd':
      return {
        title: 'HDD: Choose Next Step',
        question: 'How would you like to steer the first increment?',
        options: [
          'Propose architecture & interfaces first',
          'Draft a minimal prototype to review',
          'Focus on one specific file/function',
          'Review existing code & trade-offs first',
        ],
        assumptions: ['Agent will pause at each logical boundary for your direction'],
        placeholder: 'Tell the agent your preferred approach or constraint...',
      };
  }
}
