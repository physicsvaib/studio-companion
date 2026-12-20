import { agentEventBus } from '../core/events/eventBus';
import { logInfo, logWarn } from '../core/logging/logger';
import { defaultDecisionEngine } from '../core/permissions/decisionEngine';
import { checkPersonaToolPolicy } from '../personas/personaPolicy';
import { ToolMiddleware, composeToolMiddleware } from './toolMiddleware';
import { DiffSummary, captureSnapshot, executeTool, openDiffPreview } from './tools';

const personaPolicyMw: ToolMiddleware = async (ctx, next) => {
  const err = ctx.persona
    ? checkPersonaToolPolicy(ctx.persona.id, ctx.persona.policy, ctx.tc.function.name, ctx.parsedArgs)
    : null;
  if (err) {
    logWarn('Tool', `Blocked by persona policy: ${ctx.tc.function.name} (${err.slice(0, 120)})`);
    ctx.callbacks.onToolStart(ctx.tc, false);
    ctx.callbacks.onToolFinish(ctx.tc.id, err);
    ctx.output = err;
    ctx.approved = false;
    ctx.halted = true;
    return;
  }
  await next();
};

const decisionAndApprovalMw: ToolMiddleware = async (ctx, next) => {
  const decision = defaultDecisionEngine.evaluateTool({
    mode: ctx.mode,
    toolName: ctx.tc.function.name,
    args: ctx.parsedArgs,
  });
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
  let previewDiff: DiffSummary | undefined;
  if (needsApproval) {
    ctx.callbacks.onStatus(
      isEscalation ? `Escalated for human approval: ${ctx.tc.function.name}` : `Waiting for approval: ${ctx.tc.function.name}`,
    );
    previewDiff = await openDiffPreview(ctx.diffProvider, ctx.tc.id, ctx.tc.function.name, ctx.parsedArgs);
  } else {
    ctx.callbacks.onStatus(`Running ${ctx.tc.function.name}...`);
  }
  ctx.callbacks.onToolStart(ctx.tc, needsApproval, previewDiff, decision.reason, isEscalation);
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
    const res = await executeTool(ctx.tc.function.name, ctx.parsedArgs, ctx.tc.id, (chunk) =>
      ctx.callbacks.onToolOutput?.(ctx.tc.id, chunk),
    );
    ctx.output = res.output;
    ctx.diff = res.diff;
    const writeOk = Boolean(snap && res.diff && !/^(Tool error:|Command failed:|Error:|Blocked:)/i.test(res.output.trim()));
    if (writeOk && snap) {
      ctx.turnSnapshots.push(snap);
      await ctx.callbacks.onSnapshots([snap]);
    }
    if (res.diff) agentEventBus.emit('file:mutated', { filePath: res.diff.filePath, tool: ctx.tc.function.name });
  }
  const isErr = /^(Tool error:|Command failed:|Error:)/i.test(ctx.output.trim());
  logInfo('Tool', `Done ${ctx.tc.function.name} ms=${Date.now() - t0} chars=${ctx.output.length} error=${isErr}`);
  ctx.callbacks.onToolFinish(ctx.tc.id, ctx.output, ctx.diff);
  agentEventBus.emit('tool:finish', { callId: ctx.tc.id, output: ctx.output });
  await next();
};

export const runToolPipeline = composeToolMiddleware([personaPolicyMw, decisionAndApprovalMw, executeAndSnapshotMw]);
