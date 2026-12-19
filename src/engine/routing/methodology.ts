import { LMStudioClient } from '../../infra/llm/client';
import { ChatMessage, InteractiveDoubt, MethodologyMode } from '../../infra/llm/types';
import { getWorkspaceSummary } from '../context/context';
import { writeScratchFile } from '../../infra/storage/scratchpad';
import { defaultDoubtFor, getMethodologyLabel, getMethodologyPromptNote, parseDoubtJson } from './methodologyDefaults';

export { getMethodologyLabel, getMethodologyPromptNote };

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
        '{ "title": "...", "question": "...", "options": ["..."], "assumptions": ["..."], "placeholder": "..." }',
      ].join('\n'),
    },
    {
      role: 'user',
      content: [
        `User Request: ${userPrompt}`,
        getWorkspaceSummary(),
        attachedContext ? `Attached Context (excerpt):\n${attachedContext.slice(0, 2500)}` : '',
      ].filter(Boolean).join('\n\n'),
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
    if (methodology === 'tdd') await writeScratchFile('test_cases.md', formatted);
    else if (methodology === 'bdd') await writeScratchFile('bdd_scenarios.md', formatted);
    else if (methodology === 'ddd') await writeScratchFile('domain_model.md', formatted);
  } catch (err) {
    console.warn('[methodology] persistence skipped:', err);
  }
  return formatted;
}
