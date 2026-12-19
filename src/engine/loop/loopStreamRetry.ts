import { logWarn } from '../../core/logging/logger';
import { LMStudioClient } from '../../infra/llm/client';
import { abortableDelay, computeBackoffMs, isConnectionRefusedError, isRecoverableConnectionError } from '../../infra/llm/clientNetwork';
import { ChatMessage, TokenUsage, ToolCall, ToolDefinition } from '../../infra/llm/types';
import { trimOlderToolOutputs } from '../../tools/toolStepExecutor';
import { compactOrTrimInPlace, emergencyTrimHistory } from '../context/compactor';
import { SteerStreamOptions } from './loopTypes';

export async function handleSteerOrDropError(
  err: unknown,
  opts: SteerStreamOptions,
  steeredMidStream: boolean,
  partialText: string,
  span: { addEvent: (name: string) => void },
  runOnce: () => Promise<{ content: string; toolCalls: ToolCall[]; usage?: TokenUsage }>
): Promise<{ interrupted: boolean; content: string; toolCalls: ToolCall[]; usage?: TokenUsage }> {
  if (steeredMidStream && !opts.signal.aborted) {
    span.addEvent('steered_mid_stream');
    if (partialText.trim()) {
      const partialMsg: ChatMessage = { role: 'assistant', content: `${partialText}\n[interrupted by user steering]` };
      opts.messages.push(partialMsg);
      opts.history.push(partialMsg);
    }
    opts.onAssistantTurnEnd(partialText);
    return { interrupted: true, content: partialText, toolCalls: [] };
  }
  const msg = err instanceof Error ? err.message : String(err);
  if (!opts.signal.aborted && isRecoverableConnectionError(err)) {
    const isRefused = isConnectionRefusedError(err);
    const delayMs = computeBackoffMs(1, isRefused ? 2500 : 800);
    if (isRefused) {
      logWarn('Loop', `Server unreachable (${msg}); trimming locally and retrying in ${delayMs}ms...`);
      opts.onStatus?.(`Server unreachable — trimming context & retrying in ${Math.round(delayMs / 1000)}s...`);
      const trimmed = emergencyTrimHistory(opts.history);
      opts.history.splice(0, opts.history.length, ...trimmed);
      opts.messages.splice(1, opts.messages.length - 1, ...trimmed);
    } else {
      logWarn('Loop', `Stream dropped (${msg}); auto-compacting and retrying in ${delayMs}ms...`);
      opts.onStatus?.(`Stream dropped — auto-compacting & retrying in ${Math.round(delayMs / 1000)}s...`);
      await compactOrTrimInPlace(opts.client, opts.modelId, opts.history, opts.messages, opts.signal, true, opts.effectiveMaxCtx, opts.autoCompactThreshold);
    }
    if (!(await abortableDelay(delayMs, opts.signal))) throw err;
    return { interrupted: false, ...(await runOnce()) };
  }
  throw err;
}

export function buildStreamOnceRunner(
  client: LMStudioClient,
  opts: SteerStreamOptions,
  activeTools: ToolDefinition[],
  streamAc: AbortController,
  onDelta: (d: string) => void
): () => Promise<{ content: string; toolCalls: ToolCall[]; usage?: TokenUsage }> {
  return () =>
    client.streamChat(
      opts.modelId,
      trimOlderToolOutputs(opts.messages, 2, 400, opts.toolOutputMaxChars),
      activeTools,
      AbortSignal.any([opts.signal, streamAc.signal]),
      onDelta,
      opts.onReasoning,
      opts.temperatureOverride,
      opts.maxTokensOverride,
      opts.reasoningEffort,
      opts.reasoningControl
    );
}
