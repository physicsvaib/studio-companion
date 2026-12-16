import { getRuntimeHost } from '../../core/host/runtimeHost';
import { LMStudioClient } from '../../infra/llm/client';
import { AgentMode, ChatMessage, MethodologyMode, TokenUsage, ToolCall } from '../../infra/llm/types';
import { compactConversation } from '../context/compactor';
import { readContextConfig, resolveDevelopmentGranularity, resolveMaxAgentSteps, resolveMaxToolRetries } from '../../core/config/contextConfig';
import { DEFAULT_TOOL_OUTPUT_MAX_CHARS, MAX_AGENT_STEPS_CAP, ReasoningControlMode, ReasoningEffort, resolveClampedInt } from '../../core/config/contextConfigTypes';
import { DiffContentProvider } from '../../tools/diffProvider';
import { EscalationAttempt, EscalationInfo, ExploreState, checkRedundantExploreCall, parseToolArgsWithError, recordExploreCall, runLoopWrapSummary, runSteerAwareStream } from './loopHelpers';
import { ExploreGuard, formatLoopStatus, resolveStepReasoningEffort } from './exploreGuard';
import { ActivePersona } from '../../personas/personas';
import { buildSystemPrompt } from '../context/systemPrompt';
import { executeApprovedToolCall, handleLoadToolsCall } from '../../tools/toolStepExecutor';
import { ALL_TOOLS, DiffSummary, FileSnapshot, LOAD_TOOLS_DEF, getToolsForMode, isGitRepo, isMutatingTool } from '../../tools/tools';

export { buildSystemPrompt } from '../context/systemPrompt';
export { EscalationAttempt, EscalationInfo } from './loopHelpers';
export interface AgentCallbacks {
  onStatus: (status: string) => void; onReasoning: (delta: string) => void; onToken: (delta: string) => void;
  onAssistantTurnEnd: (content: string) => void;
  onToolStart: (call: ToolCall, requiresApproval: boolean, previewDiff?: DiffSummary, guardrailReason?: string, isEscalation?: boolean) => void;
  onToolFinish: (callId: string, result: string, diff?: DiffSummary) => void; onToolOutput?: (callId: string, chunk: string) => void;
  onSnapshots: (snapshots: FileSnapshot[]) => Promise<void> | void; onUsage: (usage: TokenUsage) => void;
  onMaxStepsReached?: (maxSteps: number) => void; requestApproval: (call: ToolCall) => Promise<boolean>;
  requestEscalation?: (info: EscalationInfo) => Promise<{ action: 'retry' | 'skip' | 'stop'; guidance?: string }>;
  consumeSteeringMessages?: () => string[]; registerSteerInterrupt?: (fn: (() => void) | undefined) => void;
}
export interface AgentLoopOptions {
  temperatureOverride?: number; maxTokensOverride?: number; disableTools?: boolean; maxTokens?: number | null;
  autoCompactThreshold?: number; maxStepsOverride?: number; reasoningEffort?: ReasoningEffort; reasoningControl?: ReasoningControlMode;
}
export async function runAgentLoop(
  client: LMStudioClient, diffProvider: DiffContentProvider, modelId: string, mode: AgentMode,
  history: ChatMessage[], signal: AbortSignal, callbacks: AgentCallbacks,
  methodology: MethodologyMode = 'standard', persona?: ActivePersona | null, options?: AgentLoopOptions
): Promise<ChatMessage[]> {
  const disableTools = Boolean(options?.disableTools);
  const host = getRuntimeHost();
  const ctxCfg = await readContextConfig();
  let stepBudget = disableTools ? 1 : (options?.maxStepsOverride ?? resolveMaxAgentSteps(ctxCfg, host.getSetting<number>('maxAgentSteps')));
  const hardCeiling = Math.min(MAX_AGENT_STEPS_CAP, Math.max(stepBudget * 2, 60));
  const maxToolRetries = resolveMaxToolRetries(ctxCfg, host.getSetting<number>('maxToolRetries'));
  const granularity = resolveDevelopmentGranularity(ctxCfg, host.getSetting<number>('developmentGranularity'));
  const toolOutputMaxChars = resolveClampedInt(ctxCfg.tool_output_max_chars, host.getSetting<number>('toolOutputMaxChars'), DEFAULT_TOOL_OUTPUT_MAX_CHARS, 500, 20000);
  const effectiveMaxCtx = options?.maxTokens || ctxCfg.manual_context_limit || ctxCfg.default_context_limit || 8192;
  const gitAvailable = disableTools ? false : await isGitRepo();
  const allowedTools = disableTools ? [] : getToolsForMode(mode === 'readonly', gitAvailable, persona?.policy?.tools);
  const allowedToolMap = new Map(allowedTools.map((t) => [t.function.name, t]));
  const allToolNames = new Set(ALL_TOOLS.map((t) => t.function.name));
  const baseTools = mode === 'readonly'
    ? ['list_files', 'read_file', 'search_text', 'get_diagnostics', 'get_symbols']
    : ['list_files', 'read_file', 'create_file', 'edit_file', 'replace_lines', 'search_text', 'run_terminal', 'run_tests', 'get_diagnostics'];
  const loadedToolNames = new Set<string>(baseTools.filter((n) => allowedToolMap.has(n)));
  const exploreGuard = new ExploreGuard();
  const getActiveTools = () => disableTools ? [] : [LOAD_TOOLS_DEF, ...Array.from(loadedToolNames).filter((n) => exploreGuard.shouldIncludeTool(n)).map((n) => allowedToolMap.get(n)).filter((t): t is NonNullable<typeof t> => Boolean(t))];
  const messages: ChatMessage[] = [buildSystemPrompt(mode, methodology, persona, gitAvailable, disableTools, granularity), ...history];
  const turnSnapshots: FileSnapshot[] = [];
  const sameCallFailures = new Map<string, number>();
  const failedAttempts: EscalationAttempt[] = [];
  let awaitingGuidanceVerification = false;
  let lastUserGuidance = '';
  let hitMaxSteps = false;
  let hadToolErrorPrevStep = false;
  let lastPhase = 'Thinking...';
  const explore: ExploreState = { fullWorkspaceListed: false, listFilesCalls: 0, seenListFiles: new Set(), seenReads: new Set() };
  const pushSteering = (notes: string[]) => notes.forEach((n) => { const m: ChatMessage = { role: 'user', content: `[USER STEERING]: ${n}` }; messages.push(m); history.push(m); });
  for (let step = 0; step < stepBudget; step++) {
    if (signal.aborted) break;
    pushSteering(callbacks.consumeSteeringMessages?.() || []);
    callbacks.onStatus(formatLoopStatus(mode, disableTools, step, stepBudget, lastPhase));
    const stepEffort = resolveStepReasoningEffort(options?.reasoningEffort, step, hadToolErrorPrevStep);
    const streamRes = await runSteerAwareStream({
      client, modelId, messages, history, activeTools: getActiveTools(), signal, toolOutputMaxChars,
      temperatureOverride: options?.temperatureOverride, maxTokensOverride: options?.maxTokensOverride, effectiveMaxCtx, autoCompactThreshold: options?.autoCompactThreshold, onStatus: callbacks.onStatus,
      reasoningEffort: stepEffort, reasoningControl: options?.reasoningControl,
      onToken: callbacks.onToken, onReasoning: callbacks.onReasoning, onAssistantTurnEnd: callbacks.onAssistantTurnEnd, registerSteerInterrupt: callbacks.registerSteerInterrupt,
    });
    if (streamRes.interrupted) continue;
    const { content, toolCalls, usage } = streamRes;
    if (usage) callbacks.onUsage(usage);
    if (usage?.prompt_tokens && usage.prompt_tokens >= effectiveMaxCtx * (options?.autoCompactThreshold ?? 0.75) && history.length >= 4 && !signal.aborted) {
      callbacks.onStatus('Compacting context mid-loop...');
      const compacted = await compactConversation(client, modelId, history, undefined, signal).catch(() => null);
      if (compacted) { history.splice(0, history.length, ...compacted.newHistory); messages.splice(1, messages.length - 1, ...compacted.newHistory); }
    }
    const assistantMsg: ChatMessage = { role: 'assistant', content: content || null, ...(toolCalls.length > 0 ? { tool_calls: toolCalls } : {}) };
    messages.push(assistantMsg); history.push(assistantMsg);
    callbacks.onAssistantTurnEnd(content);
    if (toolCalls.length === 0) {
      const pendingSteer = callbacks.consumeSteeringMessages?.() || [];
      if (pendingSteer.length > 0 && !signal.aborted) { pushSteering(pendingSteer); continue; }
      break;
    }
    const finishedCallIds = new Set<string>();
    const calledToolsThisStep: string[] = [];
    let hadMutationThisStep = false;
    let hadErrorThisStep = false;
    try {
      for (const tc of toolCalls) {
        if (signal.aborted) break;
        const { args: parsedArgs, parseError } = parseToolArgsWithError(tc.function.arguments);
        calledToolsThisStep.push(tc.function.name);
        if (parseError) {
          hadErrorThisStep = true; callbacks.onToolStart(tc, false); callbacks.onToolFinish(tc.id, parseError);
          const msg: ChatMessage = { role: 'tool', tool_call_id: tc.id, name: tc.function.name, content: parseError };
          messages.push(msg); history.push(msg); finishedCallIds.add(tc.id); continue;
        }
        if (tc.function.name === 'load_tools') { const msg = handleLoadToolsCall(tc, parsedArgs, allowedToolMap, allToolNames, loadedToolNames, callbacks); messages.push(msg); history.push(msg); continue; }
        if (allowedToolMap.has(tc.function.name)) loadedToolNames.add(tc.function.name);
        if (mode === 'readonly' && isMutatingTool(tc.function.name)) {
          const blocked = 'Blocked: Studio Companion is in Ask (Read-Only) mode.';
          callbacks.onToolStart(tc, false); callbacks.onToolFinish(tc.id, blocked);
          const msg: ChatMessage = { role: 'tool', tool_call_id: tc.id, name: tc.function.name, content: blocked };
          messages.push(msg); history.push(msg); continue;
        }
        const dedup = checkRedundantExploreCall(tc.function.name, parsedArgs, explore, loadedToolNames);
        if (dedup) {
          callbacks.onToolStart(tc, false); callbacks.onToolFinish(tc.id, dedup);
          const msg: ChatMessage = { role: 'tool', tool_call_id: tc.id, name: tc.function.name, content: dedup };
          messages.push(msg); history.push(msg); finishedCallIds.add(tc.id); continue;
        }
        const exec = await executeApprovedToolCall({ tc, parsedArgs, mode, persona, diffProvider, callbacks, turnSnapshots });
        if (exec.approved && isMutatingTool(tc.function.name)) {
          hadMutationThisStep = true; lastPhase = tc.function.name === 'run_terminal' ? 'Running command' : 'Editing files';
          explore.fullWorkspaceListed = false; explore.listFilesCalls = 0; explore.seenListFiles.clear(); explore.seenReads.clear();
          if (allowedToolMap.has('list_files')) loadedToolNames.add('list_files');
        } else if (exec.approved) { lastPhase = 'Reading codebase'; }
        recordExploreCall(tc.function.name, parsedArgs, exec.output, explore, loadedToolNames);
        let output = exec.output;
        const callSig = `${tc.function.name}::${(tc.function.arguments || '{}').trim()}`;
        const errSig = `${tc.function.name}::${output.trim().slice(0, 80)}`;
        if (/^(Tool error:|Command failed:|Error:)/i.test(output.trim()) && exec.approved) {
          hadErrorThisStep = true;
          failedAttempts.push({ tool: tc.function.name, args: (tc.function.arguments || '{}').trim().slice(0, 140), error: output.trim().slice(0, 220) });
          if (failedAttempts.length > 12) failedAttempts.shift();
          const failCount = Math.max(sameCallFailures.get(callSig) || 0, sameCallFailures.get(errSig) || 0) + 1;
          sameCallFailures.set(callSig, failCount); sameCallFailures.set(errSig, failCount);
          if ((failCount >= maxToolRetries || awaitingGuidanceVerification) && callbacks.requestEscalation) {
            callbacks.onStatus(awaitingGuidanceVerification ? 'User guidance failed · Asking for more input' : `Escalated after ${failCount} failures of ${tc.function.name}`);
            const decision = await callbacks.requestEscalation({
              taskTitle: `${tc.function.name}(${(tc.function.arguments || '{}').slice(0, 80)})`, error: output.slice(0, 300), attempts: failedAttempts.length, failedAttempts: [...failedAttempts],
              guidanceResult: awaitingGuidanceVerification ? `Tried your suggestion ("${lastUserGuidance.slice(0, 100)}") with ${tc.function.name}, which failed: ${output.slice(0, 180)}` : undefined,
            });
            sameCallFailures.delete(callSig); sameCallFailures.delete(errSig);
            if (decision.action === 'stop') {
              const stopMsg: ChatMessage = { role: 'tool', tool_call_id: tc.id, name: tc.function.name, content: `${output}\n[Stopped by user after ${failedAttempts.length} failed attempt(s).]` };
              messages.push(stopMsg); history.push(stopMsg); return history;
            }
            if (decision.action === 'skip') { awaitingGuidanceVerification = false; output = `${output}\n[Skipped by user after ${failCount} failures. Try a different approach.]`; }
            else if (decision.guidance?.trim()) {
              awaitingGuidanceVerification = true; lastUserGuidance = decision.guidance.trim();
              output = `${output}\n[USER GUIDANCE TO TEST]: "${lastUserGuidance}". Evaluate if this works and try executing it directly; if it fails or is unclear, explain why.`;
            } else { awaitingGuidanceVerification = false; }
          }
        } else { sameCallFailures.delete(callSig); if (exec.approved) { awaitingGuidanceVerification = false; lastUserGuidance = ''; } }
        const toolMsg: ChatMessage = { role: 'tool', tool_call_id: tc.id, name: tc.function.name, content: output };
        messages.push(toolMsg); history.push(toolMsg); finishedCallIds.add(tc.id);
      }
    } finally {
      for (const tc of toolCalls) {
        if (!finishedCallIds.has(tc.id) && !messages.some((m) => m.role === 'tool' && m.tool_call_id === tc.id)) {
          const abortMsg: ChatMessage = { role: 'tool', tool_call_id: tc.id, name: tc.function.name, content: 'Tool execution aborted.' };
          messages.push(abortMsg); history.push(abortMsg);
        }
      }
    }
    hadToolErrorPrevStep = hadErrorThisStep;
    const guardRes = exploreGuard.recordStep(calledToolsThisStep, hadMutationThisStep, mode);
    if (guardRes.nudgeMessage) { const gMsg: ChatMessage = { role: 'user', content: guardRes.nudgeMessage }; messages.push(gMsg); history.push(gMsg); }
    if (exploreGuard.shouldStopStagnating(mode) && !signal.aborted) { lastPhase = 'Stopping read-only loop'; break; }
    if (exploreGuard.shouldAutoExtend(mode, step, stepBudget, hardCeiling)) stepBudget = Math.min(hardCeiling, stepBudget + 15);
    else if (step === stepBudget - 1 && !signal.aborted) hitMaxSteps = true;
  }
  const lastAst = [...messages].reverse().find((m) => m.role === 'assistant');
  if (!signal.aborted && !disableTools && lastAst && (Boolean(lastAst.tool_calls?.length) || !String(lastAst.content || '').trim())) {
    await runLoopWrapSummary({ client, modelId, messages, history, signal, hitMaxSteps, maxSteps: stepBudget, toolOutputMaxChars, temperatureOverride: options?.temperatureOverride, reasoningControl: options?.reasoningControl, onStatus: callbacks.onStatus, onToken: callbacks.onToken, onReasoning: callbacks.onReasoning, onAssistantTurnEnd: callbacks.onAssistantTurnEnd, onUsage: callbacks.onUsage });
  }
  if (hitMaxSteps && !signal.aborted && !disableTools) callbacks.onMaxStepsReached?.(stepBudget);
  if (turnSnapshots.length > 0) await callbacks.onSnapshots(turnSnapshots); return history;
}
