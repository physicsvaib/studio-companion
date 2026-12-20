import { LMStudioClient } from '../../../infra/llm/client';
import { getSolidConcepts, readUddLedger, updateUddLedger, UddConceptEntry } from './uddLedger';
import { buildUddDecomposePrompt } from './uddPrompt';
import { formatTerrainBrief, parseUddTerrain } from './uddTerrain';

export const NOT_SURE_OPTION = 'No clue — show me the rabbit hole!';

export interface UddAskAnswer {
  skipped: boolean;
  selected: string[];
  otherText: string;
}

export interface UddMachineDeps {
  client: LMStudioClient;
  modelId: string;
  root: string;
  signal: AbortSignal;
  post: (msg: unknown) => void;
  askDoubt: (title: string, question: string, options: string[], placeholder: string) => Promise<UddAskAnswer>;
  searchWeb: (query: string) => Promise<string>;
}

export interface UddMachineResult {
  handled: boolean;
  uddContext: string;
}

export async function runUddStateMachine(deps: UddMachineDeps, goal: string): Promise<UddMachineResult> {
  const solid = getSolidConcepts(readUddLedger(deps.root));
  const raw = await deps.client.completeOnce(deps.modelId, [{ role: 'user', content: buildUddDecomposePrompt(goal, solid) }], deps.signal, 0.3);
  const terrain = parseUddTerrain(raw);
  if (!terrain || !terrain.checks.length) return { handled: false, uddContext: '' };
  deps.post({ type: 'info', message: formatTerrainBrief(terrain) });

  const updates: UddConceptEntry[] = [];
  const gaps: string[] = [];
  const nailed: string[] = [];
  const today = new Date().toISOString().slice(0, 10);

  for (const check of terrain.checks) {
    const ans = await deps.askDoubt(`Quick gut-check: ${check.concept}`, check.question, [...check.options, NOT_SURE_OPTION], 'Optional rough guess or question...');
    const picked = ans.selected[0] || '';
    if (!ans.skipped && picked === check.options[check.answerIndex]) {
      nailed.push(check.concept);
      updates.push({ name: check.concept, status: 'solid', updatedAt: today });
      continue;
    }
    updates.push({ name: check.concept, status: 'brush_up', updatedAt: today, searchQuery: check.searchQuery });
    const links = await deps.searchWeb(check.searchQuery);
    gaps.push(`**${check.concept}** — ${check.whyUseful}\n${check.distractorHint}\nSearch: \`${check.searchQuery}\`\n${links}`);
  }

  updateUddLedger(deps.root, updates);
  const summary = [
    nailed.length ? `**Nice — looks solid:** ${nailed.join(', ')}` : '',
    gaps.length ? `**Worth exploring before we dive deep:**\n\n${gaps.join('\n\n')}` : '**Everything checked out!** Ready whenever you want to build.',
  ].filter(Boolean).join('\n\n');
  deps.post({ type: 'info', message: summary });

  const gate = await deps.askDoubt('Ready for the next move?', 'Want to start building step 1 together, or pause while you explore those links?', ["Let's build step 1 together", 'Pause here — let me explore the links'], 'Optional note on where to start...');
  const pause = !gate.skipped && gate.selected.some((s) => s.toLowerCase().includes('pause'));
  const brushUp = updates.filter((u) => u.status === 'brush_up').map((u) => u.name);
  const uddContext = ['[UDD SESSION CONTEXT]', `Goal: ${terrain.goal}`, nailed.length ? `Solid: ${nailed.join(', ')}` : '', brushUp.length ? `Brush-up: ${brushUp.join(', ')}` : ''].filter(Boolean).join('\n');
  return { handled: pause, uddContext };
}
