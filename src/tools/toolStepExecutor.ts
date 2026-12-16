import * as path from 'path';
import { AgentMode, ChatMessage, ToolCall, ToolDefinition } from '../infra/llm/types';
import { DiffContentProvider } from './diffProvider';
import { ActivePersona } from '../personas/personas';
import { checkPersonaToolPolicy } from '../personas/personaPolicy';
import { defaultDecisionEngine } from '../core/permissions/decisionEngine';
import { agentEventBus } from '../core/events/eventBus';
import { ToolMiddleware, composeToolMiddleware } from './toolMiddleware';
import { DiffSummary, FileSnapshot, captureSnapshot, executeTool, openDiffPreview } from './tools';
import { logInfo, logWarn } from '../core/logging/logger';
import { withSpan } from '../core/logging/tracer';
import type { AgentCallbacks } from '../engine/loop/loop';

export function trimOlderToolOutputs(
  messages: ChatMessage[], keepLatest = 2, maxChars = 400, latestMaxChars = 4500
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
    const cap = keepSet.has(idx) ? latestMaxChars : (m.name === 'read_file' ? Math.max(maxChars, 1800) : maxChars);
    return m.content.length <= cap ? m : { ...m, content: `${m.content.slice(0, cap)}\n...[trimmed tool output]` };
  });
}

export function handleLoadToolsCall(
  tc: ToolCall, parsedArgs: Record<string, unknown>, allowedToolMap: Map<string, ToolDefinition>,
  allToolNames: Set<string>, loadedToolNames: Set<string>, callbacks: AgentCallbacks
): ChatMessage {
  callbacks.onStatus('Loading requested tool schemas...');
  callbacks.onToolStart(tc, false);
  const rawList = Array.isArray(parsedArgs.tools) ? parsedArgs.tools : typeof parsedArgs.tools === 'string' ? [parsedArgs.tools] : [];
  const loadedNow: string[] = []; const blockedNow: string[] = []; const unknownNow: string[] = [];
  for (const item of rawList) {
    const name = String(item || '').trim();
    if (!name) continue;
    if (allowedToolMap.has(name)) { loadedToolNames.add(name); loadedNow.push(name); }
    else if (allToolNames.has(name)) blockedNow.push(name);
    else unknownNow.push(name);
  }
  const parts: string[] = [];
  if (loadedNow.length) parts.push(`Loaded full schemas for: ${loadedNow.join(', ')}. You can now call them directly.`);
  if (blockedNow.length) parts.push(`Blocked by current mode/persona policy: ${blockedNow.join(', ')}.`);
  if (unknownNow.length) parts.push(`Unknown tool(s): ${unknownNow.join(', ')}.`);
  const out = parts.join(' ') || 'No valid tool names provided.';
  callbacks.onToolFinish(tc.id, out);
  return { role: 'tool', tool_call_id: tc.id, name: tc.function.name, content: out };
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
  mode: AgentMode, toolName: string, parsedArgs: Record<string, unknown>
): { needsApproval: boolean; isEscalation: boolean; guardrailReason?: string } {
  const decision = defaultDecisionEngine.evaluateTool({ mode, toolName, args: parsedArgs });
  if (decision.outcome === 'escalate') return { needsApproval: true, isEscalation: true, guardrailReason: decision.reason };
  if (decision.outcome === 'ask') return { needsApproval: true, isEscalation: false, guardrailReason: decision.reason };
  return { needsApproval: false, isEscalation: false };
}

const personaPolicyMw: ToolMiddleware = async (ctx, next) => {
  const err = ctx.persona ? checkPersonaToolPolicy(ctx.persona.id, ctx.persona.policy, ctx.tc.function.name, ctx.parsedArgs) : null;
  if (err) {
    logWarn('Tool', `Blocked by persona policy: ${ctx.tc.function.name} (${err.slice(0, 120)})`);
    ctx.callbacks.onToolStart(ctx.tc, false);
    ctx.callbacks.onToolFinish(ctx.tc.id, err);
    ctx.output = err; ctx.approved = false; ctx.halted = true;
    return;
  }
  await next();
};

const decisionAndApprovalMw: ToolMiddleware = async (ctx, next) => {
  const decision = defaultDecisionEngine.evaluateTool({ mode: ctx.mode, toolName: ctx.tc.function.name, args: ctx.parsedArgs });
  logInfo('Tool', `Start ${ctx.tc.function.name} decision=${decision.outcome} args=${(ctx.tc.function.arguments || '{}').slice(0, 140)}`);
  if (decision.outcome === 'deny') {
    ctx.callbacks.onToolStart(ctx.tc, false);
    ctx.output = decision.reason || 'Blocked by policy.';
    ctx.approved = false;
    ctx.callbacks.onToolFinish(ctx.tc.id, ctx.output);
    ctx.halted = true;
    return;
  }
  const needsApproval = decision.outcome === 'ask' || decision.outcome === 'escalate';
  const isEscalation = decision.outcome === 'escalate';
  const guardrailReason = decision.reason;
  let previewDiff: DiffSummary | undefined;
  if (needsApproval) {
    ctx.callbacks.onStatus(isEscalation ? `Escalated for human approval: ${ctx.tc.function.name}` : `Waiting for approval: ${ctx.tc.function.name}`);
    previewDiff = await openDiffPreview(ctx.diffProvider, ctx.tc.id, ctx.tc.function.name, ctx.parsedArgs);
  } else {
    ctx.callbacks.onStatus(`Running ${ctx.tc.function.name}...`);
  }
  ctx.callbacks.onToolStart(ctx.tc, needsApproval, previewDiff, guardrailReason, isEscalation);
  agentEventBus.emit('tool:start', { call: ctx.tc, requiresApproval: needsApproval, isEscalation });
  if (needsApproval) {
    ctx.approved = await ctx.callbacks.requestApproval(ctx.tc);
    logInfo('Tool', `Approval ${ctx.approved ? 'GRANTED' : 'REJECTED'} for ${ctx.tc.function.name}`);
    ctx.diffProvider.clear(`empty_${ctx.tc.id}`);
    ctx.diffProvider.clear(`proposed_${ctx.tc.id}`);
  }
  await next();
};

const executeAndSnapshotMw: ToolMiddleware = async (ctx, next) => {
  const t0 = Date.now();
  if (!ctx.approved) {
    ctx.output = 'Action rejected by user.';
  } else {
    ctx.callbacks.onStatus(`Applying ${ctx.tc.function.name}...`);
    const snap = await captureSnapshot(ctx.tc.function.name, ctx.parsedArgs);
    if (snap) ctx.turnSnapshots.push(snap);
    const res = await executeTool(ctx.tc.function.name, ctx.parsedArgs, ctx.tc.id, (chunk) => ctx.callbacks.onToolOutput?.(ctx.tc.id, chunk));
    ctx.output = res.output;
    ctx.diff = res.diff;
    if (snap && !/^(Tool error:|Command failed:|Error:)/i.test(res.output.trim())) await ctx.callbacks.onSnapshots([snap]);
    if (res.diff) agentEventBus.emit('file:mutated', { filePath: res.diff.filePath, tool: ctx.tc.function.name });
  }
  const isErr = /^(Tool error:|Command failed:|Error:)/i.test(ctx.output.trim());
  logInfo('Tool', `Done ${ctx.tc.function.name} ms=${Date.now() - t0} chars=${ctx.output.length} error=${isErr}`);
  ctx.callbacks.onToolFinish(ctx.tc.id, ctx.output, ctx.diff);
  agentEventBus.emit('tool:finish', { callId: ctx.tc.id, output: ctx.output });
  await next();
};

const runToolPipeline = composeToolMiddleware([personaPolicyMw, decisionAndApprovalMw, executeAndSnapshotMw]);

export async function executeApprovedToolCall(opts: {
  tc: ToolCall; parsedArgs: Record<string, unknown>; mode: AgentMode; persona?: ActivePersona | null;
  diffProvider: DiffContentProvider; callbacks: AgentCallbacks; turnSnapshots: FileSnapshot[];
}): Promise<{ output: string; approved: boolean }> {
  return withSpan('tool.exec', { tool: opts.tc.function.name, mode: opts.mode }, async (span) => {
    const ctx = { ...opts, approved: true, output: '' };
    await runToolPipeline(ctx);
    span.setAttribute('approved', ctx.approved);
    span.setAttribute('output_chars', ctx.output.length);
    span.setAttribute('error', /^(Tool error:|Command failed:|Error:)/i.test(ctx.output.trim()));
    return { output: ctx.output, approved: ctx.approved };
  });
}
