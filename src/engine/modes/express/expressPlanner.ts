import { readGuidanceTextSync } from '../../../core/config/ruleset';
import { getEffectiveMaxFileLines } from '../../../core/permissions/fileLimitGuard';
import { LMStudioClient } from '../../../infra/llm/client';
import { ChatMessage, MethodologyMode } from '../../../infra/llm/types';
import { parseHandoffTasks } from '../../../infra/storage/scratchpad';
import { ActivePersona } from '../../../personas/personas';
import { executeTool } from '../../../tools/tools';
import { estimateTextTokens, getWorkspaceSummary } from '../../context/context';
import { getMethodologyLabel, getMethodologyPromptNote } from '../../routing/methodology';
import { refineExpressPlan, summarizeExpressCompletion, writeExpressPlanScratchpad } from './expressPlanRefiner';
import { ExpressPlanOutcome, parsePlannerJson } from './expressTypes';

export { refineExpressPlan, summarizeExpressCompletion };

export async function runExpressPlanner(
  client: LMStudioClient,
  modelId: string,
  contextLength: number | null,
  userPrompt: string,
  attachedContext: string,
  signal: AbortSignal,
  onStatus: (s: string, phase?: string) => void,
  methodology: MethodologyMode = 'standard',
  discoveryContext = '',
  persona?: ActivePersona | null
): Promise<ExpressPlanOutcome> {
  onStatus('Inspecting workspace & context budget...', 'PLANNING');
  const fileListRes = await executeTool('list_files', { glob: '**/*', limit: 80 });
  const diagRes = await executeTool('get_diagnostics', {});

  const promptTokens = estimateTextTokens(userPrompt + attachedContext + fileListRes.output);
  if (contextLength && promptTokens > contextLength * 0.65) {
    return {
      canProceed: false,
      blockerReason: `Input + workspace context (~${promptTokens} tokens) already exceeds 65% of the active model's ${contextLength}-token context window. Please split this task into smaller parts manually.`,
      userOutcome: '',
      methodology,
      assumptions: [],
      tasks: [],
    };
  }

  const ctxNote = contextLength
    ? `Active LM Studio model context window: ${contextLength} tokens.`
    : 'Active LM Studio model context window: unknown (keep each task ultra-small and modular).';
  const guidance = readGuidanceTextSync();
  const maxLines = getEffectiveMaxFileLines();

  const plannerMessages: ChatMessage[] = [
    {
      role: 'system',
      content: [
        'You are the Express Planning Agent for Studio Companion.',
        persona ? `=== ACTIVE PERSONA (#${persona.id} · ${persona.name}) ===\n${persona.prompt}` : '',
        ctxNote,
        getMethodologyPromptNote(methodology),
        guidance ? `Project Guidance:\n${guidance}` : '',
        `Break the user request into small, modular, single-context-window tasks that a fresh worker agent can execute one at a time. Keep every code file under ${maxLines} lines (split larger logic across small modules).`,
        'Ground every task ONLY in the Workspace Files shown below. NEVER assume files/models/tests exist if not listed; if target files do not exist yet, the FIRST task(s) must create them with create_file.',
        'One-Feature Rule: Scope the plan to ONE cohesive task or feature slice (keeping directly related setup and cohesive parts together)—never bundle unrelated features into one plan; if multiple unrelated features were asked, plan ONLY the first one and note deferred items in user_outcome.',
        'Be CONCISE: keep "user_outcome" to 1-2 short sentences, and keep each task in "tasks" to one short line naming exact file(s).',
        'Include an "assumptions" array listing ALL assumptions, methodology constraints, and workspace/user inputs being taken in.',
        'If the task is too massive or vague to fit into small modular steps without risking context overflow, set "can_proceed": false and explain how to split it.',
        'Return ONLY valid JSON: { "can_proceed": true, "blocker_reason": "", "user_outcome": "...", "assumptions": [...], "goal_md": "...", "user_given_context_md": "...", "tasks": [...], "extracted_entities_md": "...", "relations_md": "..." }',
      ].filter(Boolean).join('\n'),
    },
    {
      role: 'user',
      content: [
        `User Request: ${userPrompt}`, '',
        getWorkspaceSummary(), '',
        `Workspace Files (sample):\n${fileListRes.output.slice(0, 3000)}`, '',
        `Current Diagnostics:\n${diagRes.output.slice(0, 1000)}`,
        `Methodology: ${getMethodologyLabel(methodology)}`,
        discoveryContext ? `\nInteractive User Alignment:\n${discoveryContext.slice(0, 2500)}` : '',
        attachedContext ? `\nAttached Context:\n${attachedContext.slice(0, 4000)}` : '',
      ].filter(Boolean).join('\n'),
    },
  ];

  onStatus('Designing concise modular plan...', 'PLANNING');
  const raw = await client.completeOnce(modelId, plannerMessages, signal);
  const parsed = parsePlannerJson(raw);

  if (!parsed.can_proceed) {
    return {
      canProceed: false,
      blockerReason: parsed.blocker_reason || 'Task is too large for the current context window. Please split it into smaller requests.',
      userOutcome: '',
      methodology,
      assumptions: [],
      tasks: [],
    };
  }

  const handoffMd = await writeExpressPlanScratchpad(parsed, discoveryContext);
  return { canProceed: true, userOutcome: parsed.user_outcome, methodology, assumptions: parsed.assumptions, tasks: parseHandoffTasks(handoffMd) };
}
