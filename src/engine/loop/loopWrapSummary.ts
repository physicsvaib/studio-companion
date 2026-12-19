import { ReasoningControlMode } from '../../core/config/contextConfigTypes';
import { logInfo } from '../../core/logging/logger';
import { withSpan } from '../../core/logging/tracer';
import { LMStudioClient } from '../../infra/llm/client';
import { ChatMessage, TokenUsage } from '../../infra/llm/types';
import { trimOlderToolOutputs } from '../../tools/toolStepExecutor';

export interface LoopWrapSummaryOptions {
  client: LMStudioClient;
  modelId: string;
  messages: ChatMessage[];
  history: ChatMessage[];
  signal: AbortSignal;
  hitMaxSteps: boolean;
  maxSteps: number;
  toolOutputMaxChars: number;
  temperatureOverride?: number;
  reasoningControl?: ReasoningControlMode;
  onStatus: (status: string) => void;
  onToken: (delta: string) => void;
  onReasoning: (delta: string) => void;
  onAssistantTurnEnd: (content: string) => void;
  onUsage: (usage: TokenUsage) => void;
}

export async function runLoopWrapSummary(opts: LoopWrapSummaryOptions): Promise<void> {
  const { client, modelId, messages, history, signal, hitMaxSteps, maxSteps, toolOutputMaxChars } = opts;
  logInfo('Loop', `Running wrap summary hitMaxSteps=${hitMaxSteps} maxSteps=${maxSteps}`);
  opts.onStatus(hitMaxSteps ? `Reached maxAgentSteps (${maxSteps}) · Summarizing...` : 'Summarizing results & next steps...');
  const wrapPrompt = hitMaxSteps
    ? `You reached the maxAgentSteps limit (${maxSteps}). Concisely state what you completed, what remains unfinished, and any concrete blocker.`
    : 'Concisely state what you completed and any concrete blocker encountered. Do not ask permission or tell the user to write the code.';
  const wrap = await withSpan('loop.wrap_summary', { model: modelId, hitMaxSteps }, () =>
    client.streamChat(
      modelId,
      [...trimOlderToolOutputs(messages, 2, 400, toolOutputMaxChars), { role: 'user', content: wrapPrompt }],
      [],
      signal,
      opts.onToken,
      opts.onReasoning,
      opts.temperatureOverride,
      512,
      'none',
      opts.reasoningControl
    )
  );
  if (wrap.usage) opts.onUsage(wrap.usage);
  if (wrap.content.trim()) {
    history.push({ role: 'assistant', content: wrap.content });
    opts.onAssistantTurnEnd(wrap.content);
  }
}
