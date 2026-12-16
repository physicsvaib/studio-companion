import { LMStudioClient } from '../../infra/llm/client';
import { ChatMessage, TokenUsage, ToolCall, ToolDefinition } from '../../infra/llm/types';
import { ReasoningControlMode, ReasoningEffort } from '../../core/config/contextConfigTypes';
import { trimOlderToolOutputs } from '../../tools/toolStepExecutor';
import { withSpan } from '../../core/logging/tracer';
import { logInfo, logWarn } from '../../core/logging/logger';
import { compactOrTrimInPlace } from '../context/compactor';

export interface EscalationAttempt {
  tool: string;
  args: string;
  error: string;
}

export interface EscalationInfo {
  taskTitle: string;
  error: string;
  attempts: number;
  failedAttempts?: EscalationAttempt[];
  guidanceResult?: string;
}

export function safeParseArgs(raw: string): Record<string, unknown> {
  return parseToolArgsWithError(raw).args;
}

export function parseToolArgsWithError(raw: string): { args: Record<string, unknown>; parseError?: string } {
  const trimmed = (raw || '').trim();
  if (!trimmed) return { args: {} };
  try {
    return { args: JSON.parse(trimmed) as Record<string, unknown> };
  } catch (err) {
    try {
      const repaired = trimmed.replace(/,\s*([}\]])/g, '$1');
      return { args: JSON.parse(repaired) as Record<string, unknown> };
    } catch {
      const msg = err instanceof Error ? err.message : String(err);
      return { args: {}, parseError: `Tool error: Invalid JSON arguments (${msg}). Pass valid JSON.` };
    }
  }
}

export async function runSteerAwareStream(opts: {
  client: LMStudioClient;
  modelId: string;
  messages: ChatMessage[];
  history: ChatMessage[];
  activeTools: ToolDefinition[];
  signal: AbortSignal;
  toolOutputMaxChars: number;
  temperatureOverride?: number;
  maxTokensOverride?: number;
  reasoningEffort?: ReasoningEffort;
  reasoningControl?: ReasoningControlMode;
  onToken: (delta: string) => void;
  onReasoning: (delta: string) => void;
  onAssistantTurnEnd: (content: string) => void;
  registerSteerInterrupt?: (fn: (() => void) | undefined) => void;
  effectiveMaxCtx?: number; autoCompactThreshold?: number; onStatus?: (s: string) => void;
}): Promise<{ interrupted: boolean; content: string; toolCalls: ToolCall[]; usage?: TokenUsage }> {
  return withSpan('loop.llm_step', { model: opts.modelId, msgs: opts.messages.length, tools: opts.activeTools.length, effort: opts.reasoningEffort || 'default' }, async (span) => {
    const streamAc = new AbortController();
    let steeredMidStream = false;
    let partialText = '';
    opts.registerSteerInterrupt?.(() => { steeredMidStream = true; streamAc.abort(); });
    const runOnce = () => opts.client.streamChat(
      opts.modelId, trimOlderToolOutputs(opts.messages, 2, 400, opts.toolOutputMaxChars), opts.activeTools,
      AbortSignal.any([opts.signal, streamAc.signal]),
      (d) => { partialText += d; opts.onToken(d); }, opts.onReasoning,
      opts.temperatureOverride, opts.maxTokensOverride, opts.reasoningEffort, opts.reasoningControl
    );
    if (await compactOrTrimInPlace(opts.client, opts.modelId, opts.history, opts.messages, opts.signal, false, opts.effectiveMaxCtx, opts.autoCompactThreshold)) opts.onStatus?.('Compacted context before next step...');
    try {
      const res = await runOnce();
      span.setAttribute('content_chars', res.content.length); span.setAttribute('tool_calls', res.toolCalls.length);
      return { interrupted: false, content: res.content, toolCalls: res.toolCalls, usage: res.usage };
    } catch (err) {
      if (steeredMidStream && !opts.signal.aborted) {
        span.addEvent('steered_mid_stream');
        if (partialText.trim()) {
          const partialMsg: ChatMessage = { role: 'assistant', content: `${partialText}\n[interrupted by user steering]` };
          opts.messages.push(partialMsg); opts.history.push(partialMsg);
        }
        opts.onAssistantTurnEnd(partialText);
        return { interrupted: true, content: partialText, toolCalls: [] };
      }
      const msg = err instanceof Error ? err.message : String(err);
      if (!opts.signal.aborted && /ECONNRESET|socket hang up|terminated|fetch failed|stream idle timeout|other side closed/i.test(msg)) {
        logWarn('Loop', `Stream dropped (${msg}); auto-compacting and retrying once...`); opts.onStatus?.('Stream dropped — auto-compacting & retrying...');
        await compactOrTrimInPlace(opts.client, opts.modelId, opts.history, opts.messages, opts.signal, true, opts.effectiveMaxCtx, opts.autoCompactThreshold);
        partialText = '';
        await new Promise((r) => setTimeout(r, 500));
        return { interrupted: false, ...(await runOnce()) };
      }
      throw err;
    } finally {
      opts.registerSteerInterrupt?.(undefined);
    }
  });
}

export async function runLoopWrapSummary(opts: {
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
}): Promise<void> {
  const { client, modelId, messages, history, signal, hitMaxSteps, maxSteps, toolOutputMaxChars } = opts;
  logInfo('Loop', `Running wrap summary hitMaxSteps=${hitMaxSteps} maxSteps=${maxSteps}`);
  opts.onStatus(hitMaxSteps ? `Reached maxAgentSteps (${maxSteps}) · Summarizing...` : 'Summarizing results & next steps...');
  const wrapPrompt = hitMaxSteps
    ? `You reached the maxAgentSteps limit (${maxSteps}). Concisely state what you completed, what remains unfinished, and any concrete blocker.`
    : 'Concisely state what you completed and any concrete blocker encountered. Do not ask permission or tell the user to write the code.';
  const wrap = await withSpan('loop.wrap_summary', { model: modelId, hitMaxSteps }, () =>
    client.streamChat(
      modelId, [...trimOlderToolOutputs(messages, 2, 400, toolOutputMaxChars), { role: 'user', content: wrapPrompt }], [], signal,
      opts.onToken, opts.onReasoning, opts.temperatureOverride, 512, 'none', opts.reasoningControl
    )
  );
  if (wrap.usage) opts.onUsage(wrap.usage);
  if (wrap.content.trim()) { history.push({ role: 'assistant', content: wrap.content }); opts.onAssistantTurnEnd(wrap.content); }
}

export interface ExploreState {
  fullWorkspaceListed: boolean;
  listFilesCalls: number;
  seenListFiles: Set<string>;
  seenReads: Set<string>;
}

export function checkRedundantExploreCall(
  name: string, args: Record<string, unknown>, state: ExploreState, loadedToolNames: Set<string>
): string | null {
  if (name === 'list_files') {
    const key = `${String(args.glob || '**/*')}::${Number(args.limit) || 100}`;
    if (state.fullWorkspaceListed || state.listFilesCalls >= 2 || state.seenListFiles.has(key)) {
      loadedToolNames.delete('list_files');
      logInfo('ExploreGuard', `Dedup blocked ${name} (${key})`);
      return 'Workspace files were already listed. Stop searching and immediately create or edit target files using create_file / edit_file.';
    }
  }
  if (name === 'read_file') {
    const key = `${String(args.path ?? args.file_path ?? '')}::${Number(args.startLine ?? args.start_line) || 1}::${Number(args.endLine ?? args.end_line) || 0}`;
    if (state.seenReads.has(key)) {
      logInfo('ExploreGuard', `Dedup blocked ${name} (${key})`);
      return 'Already read this exact file and line range. Proceed directly to create_file / edit_file.';
    }
  }
  return null;
}

export function recordExploreCall(
  name: string, args: Record<string, unknown>, output: string, state: ExploreState, loadedToolNames: Set<string>
): void {
  if (/^Tool error:/i.test(output)) return;
  if (name === 'list_files') {
    const key = `${String(args.glob || '**/*')}::${Number(args.limit) || 100}`;
    state.listFilesCalls++;
    state.seenListFiles.add(key);
    const lim = Math.min(Number(args.limit) || 100, 300);
    if (((!args.glob || args.glob === '**/*') && output.split('\n').length < lim) || state.listFilesCalls >= 2) {
      state.fullWorkspaceListed = true;
      loadedToolNames.delete('list_files');
    }
  } else if (name === 'read_file') {
    state.seenReads.add(`${String(args.path ?? args.file_path ?? '')}::${Number(args.startLine ?? args.start_line) || 1}::${Number(args.endLine ?? args.end_line) || 0}`);
  }
}
