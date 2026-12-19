import { logInfo } from '../../core/logging/logger';
import { withSpan } from '../../core/logging/tracer';
import { TokenUsage, ToolCall } from '../../infra/llm/types';
import { compactOrTrimInPlace } from '../context/compactor';
import { buildStreamOnceRunner, handleSteerOrDropError } from './loopStreamRetry';
import { EscalationAttempt, EscalationInfo, SteerStreamOptions, parseToolArgsWithError, safeParseArgs } from './loopTypes';
import { runLoopWrapSummary } from './loopWrapSummary';

export { EscalationAttempt, EscalationInfo, parseToolArgsWithError, runLoopWrapSummary, safeParseArgs };

export interface ExploreState {
  fullWorkspaceListed: boolean;
  listFilesCalls: number;
  seenListFiles: Set<string>;
  seenReads: Set<string>;
}

export async function runSteerAwareStream(
  opts: SteerStreamOptions
): Promise<{ interrupted: boolean; content: string; toolCalls: ToolCall[]; usage?: TokenUsage }> {
  return withSpan('loop.llm_step', { model: opts.modelId, msgs: opts.messages.length, tools: opts.activeTools.length, effort: opts.reasoningEffort || 'default' }, async (span) => {
    const streamAc = new AbortController();
    let steeredMidStream = false;
    let partialText = '';
    opts.registerSteerInterrupt?.(() => { steeredMidStream = true; streamAc.abort(); });
    const runOnce = buildStreamOnceRunner(opts.client, opts, opts.activeTools, streamAc, (d) => { partialText += d; opts.onToken(d); });
    if (await compactOrTrimInPlace(opts.client, opts.modelId, opts.history, opts.messages, opts.signal, false, opts.effectiveMaxCtx, opts.autoCompactThreshold)) {
      opts.onStatus?.('Compacted context before next step...');
    }
    try {
      const res = await runOnce();
      span.setAttribute('content_chars', res.content.length);
      span.setAttribute('tool_calls', res.toolCalls.length);
      return { interrupted: false, content: res.content, toolCalls: res.toolCalls, usage: res.usage };
    } catch (err) {
      return handleSteerOrDropError(err, opts, steeredMidStream, partialText, span, runOnce);
    } finally {
      opts.registerSteerInterrupt?.(undefined);
    }
  });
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
