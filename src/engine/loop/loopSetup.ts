import { readContextConfig, resolveDevelopmentGranularity, resolveMaxAgentSteps, resolveMaxToolRetries } from '../../core/config/contextConfig';
import { DEFAULT_TOOL_OUTPUT_MAX_CHARS, MAX_AGENT_STEPS_CAP, resolveClampedInt } from '../../core/config/contextConfigTypes';
import { getRuntimeHost } from '../../core/host/runtimeHost';
import { logWarn } from '../../core/logging/logger';
import { LMStudioClient } from '../../infra/llm/client';
import { AgentMode, ChatMessage, ToolCall, ToolDefinition } from '../../infra/llm/types';
import { ActivePersona } from '../../personas/personas';
import { ALL_TOOLS, FileSnapshot, getToolsForMode, isGitRepo } from '../../tools/tools';
import { compactConversation, emergencyTrimHistory, estimateHistoryTokens } from '../context/compactor';
import { runLoopWrapSummary } from './loopHelpers';
import { AgentCallbacks, AgentLoopOptions } from './loopTypes';

export interface LoopSetup {
  disableTools: boolean;
  stepBudget: number;
  hardCeiling: number;
  maxToolRetries: number;
  granularity: ReturnType<typeof resolveDevelopmentGranularity>;
  toolOutputMaxChars: number;
  effectiveMaxCtx: number;
  gitAvailable: boolean;
  allowedToolMap: Map<string, ToolDefinition>;
  allToolNames: Set<string>;
}

export async function initLoopSetup(mode: AgentMode, persona?: ActivePersona | null, options?: AgentLoopOptions): Promise<LoopSetup> {
  const disableTools = Boolean(options?.disableTools);
  const host = getRuntimeHost();
  const ctxCfg = await readContextConfig();
  const stepBudget = disableTools ? 1 : (options?.maxStepsOverride ?? resolveMaxAgentSteps(ctxCfg, host.getSetting<number>('maxAgentSteps')));
  const hardCeiling = Math.min(MAX_AGENT_STEPS_CAP, Math.max(stepBudget * 2, 60));
  const maxToolRetries = resolveMaxToolRetries(ctxCfg, host.getSetting<number>('maxToolRetries'));
  const granularity = resolveDevelopmentGranularity(ctxCfg, host.getSetting<number>('developmentGranularity'));
  const toolOutputMaxChars = resolveClampedInt(ctxCfg.tool_output_max_chars, host.getSetting<number>('toolOutputMaxChars'), DEFAULT_TOOL_OUTPUT_MAX_CHARS, 500, 20000);
  const effectiveMaxCtx = options?.maxTokens || ctxCfg.manual_context_limit || ctxCfg.default_context_limit || 8192;
  const gitAvailable = disableTools ? false : await isGitRepo();
  const allowedTools = disableTools ? [] : getToolsForMode(mode === 'readonly', gitAvailable, persona?.policy?.tools);
  return {
    disableTools,
    stepBudget,
    hardCeiling,
    maxToolRetries,
    granularity,
    toolOutputMaxChars,
    effectiveMaxCtx,
    gitAvailable,
    allowedToolMap: new Map(allowedTools.map((t) => [t.function.name, t])),
    allToolNames: new Set(ALL_TOOLS.map((t) => t.function.name)),
  };
}

export function pushToolMessage(messages: ChatMessage[], history: ChatMessage[], tc: ToolCall, content: string): void {
  const msg: ChatMessage = { role: 'tool', tool_call_id: tc.id, name: tc.function.name, content };
  messages.push(msg);
  history.push(msg);
}

export function abortUnfinishedToolCalls(toolCalls: ToolCall[], finishedCallIds: Set<string>, messages: ChatMessage[], history: ChatMessage[]): void {
  for (const tc of toolCalls) {
    if (!finishedCallIds.has(tc.id) && !messages.some((m) => m.role === 'tool' && m.tool_call_id === tc.id)) {
      pushToolMessage(messages, history, tc, 'Tool execution aborted.');
    }
  }
}

export async function compactMidLoopIfNeeded(
  client: LMStudioClient, modelId: string, history: ChatMessage[], messages: ChatMessage[], signal: AbortSignal,
  callbacks: AgentCallbacks, promptTokens: number | undefined, effectiveMaxCtx: number, threshold: number
): Promise<void> {
  const estTokens = Math.max(promptTokens || 0, estimateHistoryTokens(messages));
  if (estTokens < effectiveMaxCtx * threshold || history.length < 4 || signal.aborted) return;
  callbacks.onStatus('Compacting context mid-loop...');
  const compacted = await compactConversation(client, modelId, history, undefined, signal).catch((err) => { logWarn('Compactor', `Mid-loop compaction failed; trimming locally: ${err instanceof Error ? err.message : String(err)}`); callbacks.onStatus('Compaction failed — trimming context locally...'); return null; });
  const next = compacted ? compacted.newHistory : emergencyTrimHistory(history);
  if (!compacted && next.length >= history.length) return;
  history.splice(0, history.length, ...next);
  messages.splice(1, messages.length - 1, ...next);
}

export async function finalizeAgentLoop(
  client: LMStudioClient, modelId: string, messages: ChatMessage[], history: ChatMessage[], signal: AbortSignal,
  callbacks: AgentCallbacks, setup: LoopSetup, hitMaxSteps: boolean, stepBudget: number, turnSnapshots: FileSnapshot[], options?: AgentLoopOptions
): Promise<ChatMessage[]> {
  const lastAst = [...messages].reverse().find((m) => m.role === 'assistant');
  if (!signal.aborted && !setup.disableTools && lastAst && (Boolean(lastAst.tool_calls?.length) || !String(lastAst.content || '').trim())) {
    await runLoopWrapSummary({
      client, modelId, messages, history, signal, hitMaxSteps, maxSteps: stepBudget, toolOutputMaxChars: setup.toolOutputMaxChars,
      temperatureOverride: options?.temperatureOverride, reasoningControl: options?.reasoningControl,
      onStatus: callbacks.onStatus, onToken: callbacks.onToken, onReasoning: callbacks.onReasoning, onAssistantTurnEnd: callbacks.onAssistantTurnEnd, onUsage: callbacks.onUsage,
    });
  }
  if (hitMaxSteps && !signal.aborted && !setup.disableTools) callbacks.onMaxStepsReached?.(stepBudget);
  if (turnSnapshots.length > 0) await callbacks.onSnapshots(turnSnapshots);
  return history;
}
