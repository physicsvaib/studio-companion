import { resolveFastModel } from '../../core/config/contextConfig';
import { LMStudioClient } from '../../infra/llm/client';
import { ChatMessage } from '../../infra/llm/types';
import { CompactionResult, parseCompactionJson } from './compactorParser';
import {
  buildCompactionAnchor,
  buildCompactionMessages,
  loadCompactionScratchRef,
  persistCompactionScratchpad,
} from './compactorScratchpad';
import { estimateTextTokens } from './context';

export { CompactionEntities, CompactionResult } from './compactorParser';

export function estimateHistoryTokens(messages: ChatMessage[]): number {
  let total = 0;
  for (const m of messages) {
    if (Array.isArray(m.content)) {
      for (const part of m.content) total += part.type === 'text' ? estimateTextTokens(part.text) : 512;
    } else {
      total += estimateTextTokens(m.content || '');
    }
    if (m.tool_calls) total += estimateTextTokens(JSON.stringify(m.tool_calls));
  }
  return total;
}

export async function compactConversation(
  client: LMStudioClient,
  modelId: string,
  history: ChatMessage[],
  customFocus?: string,
  signal?: AbortSignal
): Promise<{ newHistory: ChatMessage[]; result: CompactionResult } | null> {
  if (history.length < 2) return null;
  const tokensBefore = estimateHistoryTokens(history);
  const { existingGoal, scratchRef } = await loadCompactionScratchRef();
  const targetModel = await resolveFastModel(modelId);
  const raw = await client.completeOnce(targetModel, buildCompactionMessages(history, scratchRef, customFocus), signal);
  const parsed = parseCompactionJson(raw);
  await persistCompactionScratchpad(existingGoal, parsed);

  const newHistory: ChatMessage[] = [{ role: 'user', content: buildCompactionAnchor(parsed) }];
  return {
    newHistory,
    result: {
      entities: parsed.entities,
      summary_lines: parsed.summary_lines,
      compactedMessages: history.length,
      tokensBefore,
      tokensAfter: estimateHistoryTokens(newHistory),
    },
  };
}

export function emergencyTrimHistory(history: ChatMessage[], keepTail = 4): ChatMessage[] {
  if (history.length <= keepTail + 1) return history;
  const firstUser = history.find((m) => m.role === 'user');
  const tail = history.slice(-keepTail);
  const dropped = history.length - tail.length - (firstUser && !tail.includes(firstUser) ? 1 : 0);
  const out: ChatMessage[] = [];
  if (firstUser && !tail.includes(firstUser)) out.push(firstUser);
  out.push({ role: 'user', content: `[AUTO-COMPACTED ${dropped} older messages to prevent context overflow. Continue from the latest state.]` });
  return [...out, ...tail];
}

export async function compactOrTrimInPlace(
  client: LMStudioClient,
  modelId: string,
  history: ChatMessage[],
  messages: ChatMessage[],
  signal?: AbortSignal,
  force = false,
  effectiveMaxCtx = 32768,
  threshold = 0.75
): Promise<boolean> {
  if (history.length < 4 || signal?.aborted) return false;
  if (!force && estimateHistoryTokens(messages) < effectiveMaxCtx * threshold) return false;
  const compacted = await compactConversation(client, modelId, history, undefined, signal).catch(() => null);
  const next = compacted ? compacted.newHistory : emergencyTrimHistory(history);
  if (next.length >= history.length && !compacted) return false;
  history.splice(0, history.length, ...next);
  messages.splice(1, messages.length - 1, ...next);
  return true;
}
