import * as path from 'path';
import { withSpan } from '../core/logging/tracer';
import { defaultDecisionEngine } from '../core/permissions/decisionEngine';
import { AgentMode, ChatMessage, ToolCall } from '../infra/llm/types';
import { ActivePersona } from '../personas/personas';
import { DiffContentProvider } from './diffProvider';
import { handleLoadToolsCall } from './toolLoopHelpers';
import { runToolPipeline } from './toolPipelineSteps';
import { FileSnapshot } from './tools';
import type { AgentCallbacks } from '../engine/loop/loop';

export { handleLoadToolsCall };

export function trimOlderToolOutputs(
  messages: ChatMessage[],
  keepLatest = 2,
  maxChars = 400,
  latestMaxChars = 4500,
): ChatMessage[] {
  const toolIndices: number[] = [];
  const readIndices: number[] = [];
  for (let i = 0; i < messages.length; i++) {
    if (messages[i].role !== 'tool') continue;
    toolIndices.push(i);
    if (messages[i].name === 'read_file') readIndices.push(i);
  }
  if (toolIndices.length <= keepLatest) return messages;
  const keepSet = new Set([...toolIndices.slice(-keepLatest), ...readIndices.slice(-4)]);
  return messages.map((m, idx) => {
    if (m.role !== 'tool' || typeof m.content !== 'string') return m;
    const cap = keepSet.has(idx) ? latestMaxChars : m.name === 'read_file' ? Math.max(maxChars, 1800) : maxChars;
    return m.content.length <= cap ? m : { ...m, content: `${m.content.slice(0, cap)}\n...[trimmed tool output]` };
  });
}

export function isOutsideProjectPath(rawPath: string, workspaceRoot?: string): boolean {
  const p = rawPath.trim();
  if (!p) return false;
  if (p.startsWith('~/') || /(^|[\\/])\.\.([\\/]|$)/.test(p)) return true;
  if (path.isAbsolute(p)) {
    if (!workspaceRoot) return true;
    const rel = path.relative(path.resolve(workspaceRoot), path.resolve(p));
    return rel.startsWith('..') || path.isAbsolute(rel);
  }
  return false;
}

export function evaluateToolApproval(
  mode: AgentMode,
  toolName: string,
  parsedArgs: Record<string, unknown>,
): { needsApproval: boolean; isEscalation: boolean; guardrailReason?: string } {
  const decision = defaultDecisionEngine.evaluateTool({ mode, toolName, args: parsedArgs });
  if (decision.outcome === 'escalate') return { needsApproval: true, isEscalation: true, guardrailReason: decision.reason };
  if (decision.outcome === 'ask') return { needsApproval: true, isEscalation: false, guardrailReason: decision.reason };
  return { needsApproval: false, isEscalation: false };
}

export async function executeApprovedToolCall(opts: {
  tc: ToolCall;
  parsedArgs: Record<string, unknown>;
  mode: AgentMode;
  persona?: ActivePersona | null;
  diffProvider: DiffContentProvider;
  callbacks: AgentCallbacks;
  turnSnapshots: FileSnapshot[];
}): Promise<{ output: string; approved: boolean }> {
  const toolName = opts.tc.function.name;
  const paramsJson = JSON.stringify(opts.parsedArgs || {}).slice(0, 3500);
  return withSpan('tool.exec', { tool: toolName, 'tool.name': toolName, 'openinference.span.kind': 'TOOL', mode: opts.mode, 'tool.parameters': paramsJson, 'input.value': paramsJson }, async (span) => {
    if (opts.persona?.id) span.setAttribute('persona', opts.persona.id);
    const ctx = { ...opts, approved: true, output: '' };
    await runToolPipeline(ctx);
    const isErr = /^(Tool error:|Command failed:|Error:)/i.test(ctx.output.trim());
    span.setAttribute('approved', ctx.approved);
    span.setAttribute('output_chars', ctx.output.length);
    span.setAttribute('output.value', ctx.output.slice(0, 3500));
    span.setAttribute('error', isErr);
    return { output: ctx.output, approved: ctx.approved };
  });
}
