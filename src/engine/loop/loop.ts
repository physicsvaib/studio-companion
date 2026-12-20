import { LMStudioClient } from '../../infra/llm/client';
import { AgentMode, ChatMessage, MethodologyMode } from '../../infra/llm/types';
import { ActivePersona } from '../../personas/personas';
import { DiffContentProvider } from '../../tools/diffProvider';
import { executeApprovedToolCall, handleLoadToolsCall } from '../../tools/toolStepExecutor';
import { FileSnapshot, LOAD_TOOLS_DEF, isMutatingTool } from '../../tools/tools';
import { buildSystemPrompt } from '../context/systemPrompt';
import { ExploreGuard, formatLoopStatus, resolveStepReasoningEffort } from './exploreGuard';
import { EscalationAttempt, EscalationInfo, ExploreState, checkRedundantExploreCall, parseToolArgsWithError, recordExploreCall, runSteerAwareStream } from './loopHelpers';
import { abortUnfinishedToolCalls, compactMidLoopIfNeeded, finalizeAgentLoop, initLoopSetup, pushToolMessage } from './loopSetup';
import { syncLiveModeInLoop } from './loopModeSync';
import { AgentCallbacks, AgentLoopOptions } from './loopTypes';

export { buildSystemPrompt } from '../context/systemPrompt';
export { AgentCallbacks, AgentLoopOptions, EscalationAttempt, EscalationInfo };

export async function runAgentLoop(client: LMStudioClient, diffProvider: DiffContentProvider, modelId: string, mode: AgentMode, history: ChatMessage[], signal: AbortSignal, callbacks: AgentCallbacks, methodology: MethodologyMode = 'standard', persona?: ActivePersona | null, options?: AgentLoopOptions): Promise<ChatMessage[]> {
  const setup = await initLoopSetup(mode, persona, options);
  let activeMode: AgentMode = callbacks.getCurrentMode?.() ?? mode;
  let stepBudget = setup.stepBudget;
  const baseTools = mode === 'readonly' ? ['list_files', 'read_file', 'search_text', 'get_diagnostics', 'get_symbols'] : ['list_files', 'read_file', 'create_file', 'edit_file', 'replace_lines', 'search_text', 'run_terminal', 'run_tests', 'get_diagnostics'];
  const loadedToolNames = new Set<string>(baseTools.filter((n) => setup.allowedToolMap.has(n)));
  const exploreGuard = new ExploreGuard();
  const getActiveTools = () => setup.disableTools ? [] : [LOAD_TOOLS_DEF, ...Array.from(loadedToolNames).filter((n) => exploreGuard.shouldIncludeTool(n)).map((n) => setup.allowedToolMap.get(n)).filter((t): t is NonNullable<typeof t> => Boolean(t))];
  const messages: ChatMessage[] = [buildSystemPrompt(mode, methodology, persona, setup.gitAvailable, setup.disableTools, setup.granularity), ...history];
  const turnSnapshots: FileSnapshot[] = [];
  const sameCallFailures = new Map<string, number>();
  const failedAttempts: EscalationAttempt[] = [];
  let awaitingGuidanceVerification = false, lastUserGuidance = '', lastPhase = 'Thinking...', hitMaxSteps = false, hadToolErrorPrevStep = false, emptyReplyRetries = 0;
  const explore: ExploreState = { fullWorkspaceListed: false, listFilesCalls: 0, seenListFiles: new Set(), seenReads: new Set() };
  const pushSteering = (notes: string[]) => notes.forEach((n) => { const m: ChatMessage = { role: 'user', content: `[USER STEERING]: ${n}` }; messages.push(m); history.push(m); });

  for (let step = 0; step < stepBudget && !signal.aborted; step++) {
    activeMode = syncLiveModeInLoop({ nextMode: callbacks.getCurrentMode?.(), activeMode, methodology, persona, gitAvailable: setup.gitAvailable, disableTools: setup.disableTools, granularity: setup.granularity, allowedToolMap: setup.allowedToolMap, loadedToolNames, messages });
    pushSteering(callbacks.consumeSteeringMessages?.() || []);
    callbacks.onStatus(formatLoopStatus(activeMode, setup.disableTools, step, stepBudget, lastPhase));
    const stepEffort = resolveStepReasoningEffort(options?.reasoningEffort, step, hadToolErrorPrevStep);
    const streamRes = await runSteerAwareStream({ client, modelId, messages, history, activeTools: getActiveTools(), signal, toolOutputMaxChars: setup.toolOutputMaxChars, temperatureOverride: options?.temperatureOverride, maxTokensOverride: options?.maxTokensOverride, effectiveMaxCtx: setup.effectiveMaxCtx, autoCompactThreshold: options?.autoCompactThreshold, onStatus: callbacks.onStatus, reasoningEffort: stepEffort, reasoningControl: options?.reasoningControl, onToken: callbacks.onToken, onReasoning: callbacks.onReasoning, onAssistantTurnEnd: callbacks.onAssistantTurnEnd, registerSteerInterrupt: callbacks.registerSteerInterrupt });
    if (streamRes.interrupted) { step--; continue; }
    const { content, toolCalls, usage } = streamRes;
    if (usage) callbacks.onUsage(usage);
    await compactMidLoopIfNeeded(client, modelId, history, messages, signal, callbacks, usage?.prompt_tokens, setup.effectiveMaxCtx, options?.autoCompactThreshold ?? 0.75);
    const assistantMsg: ChatMessage = { role: 'assistant', content: content || null, ...(toolCalls.length > 0 ? { tool_calls: toolCalls } : {}) };
    messages.push(assistantMsg); history.push(assistantMsg);
    callbacks.onAssistantTurnEnd(content);
    if (toolCalls.length === 0) {
      const pendingSteer = callbacks.consumeSteeringMessages?.() || [];
      if (pendingSteer.length > 0 && !signal.aborted) { pushSteering(pendingSteer); continue; }
      if (!content.trim() && !signal.aborted && emptyReplyRetries < 1) { emptyReplyRetries++; callbacks.onStatus('Empty reply from model — retrying...'); const nudge: ChatMessage = { role: 'user', content: 'Your previous reply was empty. Answer the user directly using the tool results above.' }; messages.push(nudge); history.push(nudge); continue; }
      break;
    }
    const finishedCallIds = new Set<string>(), calledToolsThisStep: string[] = [];
    let hadMutationThisStep = false, hadErrorThisStep = false;
    try {
      for (const tc of toolCalls) {
        if (signal.aborted) break;
        const { args: parsedArgs, parseError } = parseToolArgsWithError(tc.function.arguments);
        calledToolsThisStep.push(tc.function.name);
        if (parseError) { hadErrorThisStep = true; callbacks.onToolStart(tc, false); callbacks.onToolFinish(tc.id, parseError); pushToolMessage(messages, history, tc, parseError); finishedCallIds.add(tc.id); continue; }
        if (tc.function.name === 'load_tools') { const msg = handleLoadToolsCall(tc, parsedArgs, setup.allowedToolMap, setup.allToolNames, loadedToolNames, callbacks); messages.push(msg); history.push(msg); continue; }
        if (setup.allowedToolMap.has(tc.function.name)) loadedToolNames.add(tc.function.name);
        if (activeMode === 'readonly' && isMutatingTool(tc.function.name)) { const blocked = 'Blocked: Studio Companion is in Ask (Read-Only) mode.'; callbacks.onToolStart(tc, false); callbacks.onToolFinish(tc.id, blocked); pushToolMessage(messages, history, tc, blocked); continue; }
        const dedup = checkRedundantExploreCall(tc.function.name, parsedArgs, explore, loadedToolNames);
        if (dedup) { callbacks.onToolStart(tc, false); callbacks.onToolFinish(tc.id, dedup); pushToolMessage(messages, history, tc, dedup); finishedCallIds.add(tc.id); continue; }
        const exec = await executeApprovedToolCall({ tc, parsedArgs, mode: activeMode, persona, diffProvider, callbacks, turnSnapshots });
        if (exec.approved && isMutatingTool(tc.function.name)) { hadMutationThisStep = true; lastPhase = tc.function.name === 'run_terminal' ? 'Running command' : 'Editing files'; explore.fullWorkspaceListed = false; explore.listFilesCalls = 0; explore.seenListFiles.clear(); explore.seenReads.clear(); if (setup.allowedToolMap.has('list_files')) loadedToolNames.add('list_files'); }
        else if (exec.approved) lastPhase = 'Reading codebase';
        recordExploreCall(tc.function.name, parsedArgs, exec.output, explore, loadedToolNames);
        let output = exec.output;
        const callSig = `${tc.function.name}::${(tc.function.arguments || '{}').trim()}`, errSig = `${tc.function.name}::${output.trim().slice(0, 80)}`;
        if (/^(Tool error:|Command failed:|Error:)/i.test(output.trim()) && exec.approved) {
          hadErrorThisStep = true;
          failedAttempts.push({ tool: tc.function.name, args: (tc.function.arguments || '{}').trim().slice(0, 140), error: output.trim().slice(0, 220) });
          if (failedAttempts.length > 12) failedAttempts.shift();
          const failCount = Math.max(sameCallFailures.get(callSig) || 0, sameCallFailures.get(errSig) || 0) + 1;
          sameCallFailures.set(callSig, failCount); sameCallFailures.set(errSig, failCount);
          if ((failCount >= setup.maxToolRetries || awaitingGuidanceVerification) && callbacks.requestEscalation) {
            callbacks.onStatus(awaitingGuidanceVerification ? 'User guidance failed · Asking for more input' : `Escalated after ${failCount} failures of ${tc.function.name}`);
            const decision = await callbacks.requestEscalation({ taskTitle: `${tc.function.name}(${(tc.function.arguments || '{}').slice(0, 80)})`, error: output.slice(0, 300), attempts: failedAttempts.length, failedAttempts: [...failedAttempts], guidanceResult: awaitingGuidanceVerification ? `Tried your suggestion ("${lastUserGuidance.slice(0, 100)}") with ${tc.function.name}, which failed: ${output.slice(0, 180)}` : undefined });
            sameCallFailures.delete(callSig); sameCallFailures.delete(errSig);
            if (decision.action === 'stop') { pushToolMessage(messages, history, tc, `${output}\n[Stopped by user after ${failedAttempts.length} failed attempt(s).]`); return history; }
            if (decision.action === 'skip') { awaitingGuidanceVerification = false; output = `${output}\n[Skipped by user after ${failCount} failures. Try a different approach.]`; }
            else if (decision.guidance?.trim()) { awaitingGuidanceVerification = true; lastUserGuidance = decision.guidance.trim(); output = `${output}\n[USER GUIDANCE TO TEST]: "${lastUserGuidance}". Evaluate if this works and try executing it directly; if it fails or is unclear, explain why.`; }
            else awaitingGuidanceVerification = false;
          }
        } else { sameCallFailures.delete(callSig); if (exec.approved) { awaitingGuidanceVerification = false; lastUserGuidance = ''; } }
        pushToolMessage(messages, history, tc, output); finishedCallIds.add(tc.id);
      }
    } finally { abortUnfinishedToolCalls(toolCalls, finishedCallIds, messages, history); }
    hadToolErrorPrevStep = hadErrorThisStep;
    const guardRes = exploreGuard.recordStep(calledToolsThisStep, hadMutationThisStep, activeMode);
    if (guardRes.nudgeMessage) { const gMsg: ChatMessage = { role: 'user', content: guardRes.nudgeMessage }; messages.push(gMsg); history.push(gMsg); }
    if (exploreGuard.shouldStopStagnating(activeMode) && !signal.aborted) { lastPhase = 'Stopping read-only loop'; break; }
    if (exploreGuard.shouldAutoExtend(activeMode, step, stepBudget, setup.hardCeiling)) stepBudget = Math.min(setup.hardCeiling, stepBudget + 15);
    else if (step === stepBudget - 1 && !signal.aborted) hitMaxSteps = true;
  }
  return finalizeAgentLoop(client, modelId, messages, history, signal, callbacks, setup, hitMaxSteps, stepBudget, turnSnapshots, options);
}
