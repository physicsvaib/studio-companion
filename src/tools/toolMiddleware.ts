import { AgentMode, ToolCall } from '../infra/llm/types';
import { ActivePersona } from '../personas/personas';
import { DiffContentProvider } from './diffProvider';
import { DiffSummary, FileSnapshot } from './snapshotDiff';
import type { AgentCallbacks } from '../engine/loop/loop';

export interface ToolMiddlewareContext {
  tc: ToolCall;
  parsedArgs: Record<string, unknown>;
  mode: AgentMode;
  persona?: ActivePersona | null;
  diffProvider: DiffContentProvider;
  callbacks: AgentCallbacks;
  turnSnapshots: FileSnapshot[];
  approved: boolean;
  output: string;
  diff?: DiffSummary;
  halted?: boolean;
}

export type ToolMiddleware = (
  ctx: ToolMiddlewareContext,
  next: () => Promise<void>
) => Promise<void>;

export function composeToolMiddleware(middlewares: ToolMiddleware[]): (ctx: ToolMiddlewareContext) => Promise<void> {
  return async (ctx: ToolMiddlewareContext) => {
    let idx = -1;
    const dispatch = async (i: number): Promise<void> => {
      if (i <= idx) throw new Error('ToolMiddleware next() called multiple times');
      idx = i;
      const fn = middlewares[i];
      if (!fn || ctx.halted) return;
      await fn(ctx, () => dispatch(i + 1));
    };
    await dispatch(0);
  };
}
