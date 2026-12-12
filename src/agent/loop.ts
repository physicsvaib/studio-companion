import * as vscode from 'vscode';
import { LMStudioClient } from '../lmstudio/client';
import { AgentMode, ChatMessage, MethodologyMode, TokenUsage, ToolCall } from '../lmstudio/types';
import { readContextConfig, resolveMaxAgentSteps } from './contextConfig';
import { DiffContentProvider } from './diffProvider';
import { ActivePersona } from './personas';
import { buildSystemPrompt } from './systemPrompt';
import { executeApprovedToolCall, handleLoadToolsCall, trimOlderToolOutputs } from './toolStepExecutor';
import { ALL_TOOLS, DiffSummary, FileSnapshot, LOAD_TOOLS_DEF, getToolsForMode, isGitRepo, isMutatingTool } from './tools';

export { buildSystemPrompt } from './systemPrompt';

export interface AgentCallbacks {
  onStatus: (status: string) => void;
  onReasoning: (delta: string) => void;
  onToken: (delta: string) => void;
  onAssistantTurnEnd: (content: string) => void;
  onToolStart: (call: ToolCall, requiresApproval: boolean, previewDiff?: DiffSummary, guardrailReason?: string, isEscalation?: boolean) => void;
  onToolFinish: (callId: string, result: string, diff?: DiffSummary) => void;
  onToolOutput?: (callId: string, chunk: string) => void;
  onSnapshots: (snapshots: FileSnapshot[]) => Promise<void> | void;
  onUsage: (usage: TokenUsage) => void;
  onMaxStepsReached?: (maxSteps: number) => void;
  requestApproval: (call: ToolCall) => Promise<boolean>;
  requestEscalation?: (info: { taskTitle: string; error: string; attempts: number }) => Promise<{ action: 'retry' | 'skip' | 'stop'; guidance?: string }>;
  consumeSteeringMessages?: () => string[];
}

export interface AgentLoopOptions {
  temperatureOverride?: number;
  maxTokensOverride?: number;
  disableTools?: boolean;
}

export async function runAgentLoop(
  client: LMStudioClient,
  diffProvider: DiffContentProvider,
  modelId: string,
  mode: AgentMode,
  history: ChatMessage[],
  signal: AbortSignal,
  callbacks: AgentCallbacks,
  methodology: MethodologyMode = 'standard',
  persona?: ActivePersona | null,
  options?: AgentLoopOptions
): Promise<ChatMessage[]> {
  const disableTools = Boolean(options?.disableTools);
  const settingMax = vscode.workspace.getConfiguration('studioCompanion').get<number>('maxAgentSteps');
  const maxSteps = disableTools ? 1 : resolveMaxAgentSteps(await readContextConfig(), settingMax);
  const gitAvailable = disableTools ? false : await isGitRepo();
  const allowedTools = disableTools ? [] : getToolsForMode(mode === 'readonly', gitAvailable, persona?.policy?.tools);
  const allowedToolMap = new Map(allowedTools.map((t) => [t.function.name, t]));
  const allToolNames = new Set(ALL_TOOLS.map((t) => t.function.name));
  const loadedToolNames = new Set<string>(['list_files', 'read_file'].filter((n) => allowedToolMap.has(n)));
  const getActiveTools = () =>
    disableTools ? [] : [LOAD_TOOLS_DEF, ...Array.from(loadedToolNames).map((n) => allowedToolMap.get(n)).filter((t): t is NonNullable<typeof t> => Boolean(t))];

  const messages: ChatMessage[] = [buildSystemPrompt(mode, methodology, persona, gitAvailable, disableTools), ...history];
  const turnSnapshots: FileSnapshot[] = [];
  const sameCallFailures = new Map<string, number>();
  let hitMaxSteps = false;

  for (let step = 0; step < maxSteps; step++) {
    if (signal.aborted) break;
    for (const note of callbacks.consumeSteeringMessages?.() || []) {
      const steerMsg: ChatMessage = { role: 'user', content: `[USER STEERING]: ${note}` };
      messages.push(steerMsg);
      history.push(steerMsg);
    }

    callbacks.onStatus(disableTools ? 'Answering...' : `Step ${step + 1}/${maxSteps} · Thinking...`);
    const { content, toolCalls, usage } = await client.streamChat(
      modelId,
      trimOlderToolOutputs(messages),
      getActiveTools(),
      signal,
      callbacks.onToken,
      callbacks.onReasoning,
      options?.temperatureOverride,
      options?.maxTokensOverride
    );
    if (usage) callbacks.onUsage(usage);

    const assistantMsg: ChatMessage = { role: 'assistant', content: content || null, ...(toolCalls.length > 0 ? { tool_calls: toolCalls } : {}) };
    messages.push(assistantMsg);
    history.push(assistantMsg);
    callbacks.onAssistantTurnEnd(content);
    if (toolCalls.length === 0) break;

    const finishedCallIds = new Set<string>();
    try {
      for (const tc of toolCalls) {
      if (signal.aborted) break;
      const parsedArgs = safeParseArgs(tc.function.arguments);

      if (tc.function.name === 'load_tools') {
        const msg = handleLoadToolsCall(tc, parsedArgs, allowedToolMap, allToolNames, loadedToolNames, callbacks);
        messages.push(msg); history.push(msg);
        continue;
      }
      if (allowedToolMap.has(tc.function.name)) loadedToolNames.add(tc.function.name);

      if (mode === 'readonly' && isMutatingTool(tc.function.name)) {
        callbacks.onToolStart(tc, false);
        const blocked = 'Blocked: Studio Companion is in Ask (Read-Only) mode.';
        callbacks.onToolFinish(tc.id, blocked);
        const msg: ChatMessage = { role: 'tool', tool_call_id: tc.id, name: tc.function.name, content: blocked };
        messages.push(msg); history.push(msg);
        continue;
      }

      const exec = await executeApprovedToolCall({ tc, parsedArgs, mode, persona, diffProvider, callbacks, turnSnapshots });
      let output = exec.output;
      const callSig = `${tc.function.name}::${(tc.function.arguments || '{}').trim()}`;
      if (/^(Tool error:|Command failed:|Error:)/i.test(output.trim()) && exec.approved) {
        const failCount = (sameCallFailures.get(callSig) || 0) + 1;
        sameCallFailures.set(callSig, failCount);
        if (failCount >= 3 && callbacks.requestEscalation) {
          callbacks.onStatus(`Escalated after 3 failures of ${tc.function.name}`);
          const decision = await callbacks.requestEscalation({
            taskTitle: `${tc.function.name}(${(tc.function.arguments || '{}').slice(0, 80)})`,
            error: output.slice(0, 300),
            attempts: failCount,
          });
          sameCallFailures.delete(callSig);
          if (decision.action === 'stop') {
            const stopMsg: ChatMessage = { role: 'tool', tool_call_id: tc.id, name: tc.function.name, content: `${output}\n[Stopped by user after 3 consecutive failures of this call.]` };
            messages.push(stopMsg); history.push(stopMsg);
            return history;
          }
          output = decision.action === 'skip'
            ? `${output}\n[Skipped by user after 3 failures. Try a different approach.]`
            : decision.guidance ? `${output}\n[USER GUIDANCE]: ${decision.guidance}` : output;
        }
      } else {
        sameCallFailures.delete(callSig);
      }

      const toolMsg: ChatMessage = { role: 'tool', tool_call_id: tc.id, name: tc.function.name, content: output };
      messages.push(toolMsg); history.push(toolMsg);
      finishedCallIds.add(tc.id);
    }
    } finally {
      for (const tc of toolCalls) {
        if (!finishedCallIds.has(tc.id) && !messages.some((m) => m.role === 'tool' && m.tool_call_id === tc.id)) {
          const abortMsg: ChatMessage = { role: 'tool', tool_call_id: tc.id, name: tc.function.name, content: 'Tool execution aborted.' };
          messages.push(abortMsg); history.push(abortMsg);
        }
      }
    }
    if (step === maxSteps - 1 && !signal.aborted) hitMaxSteps = true;
  }

  const lastAst = [...messages].reverse().find((m) => m.role === 'assistant');
  const needsSummary = !signal.aborted && !disableTools && lastAst && (Boolean(lastAst.tool_calls?.length) || !String(lastAst.content || '').trim());
  if (needsSummary) {
    callbacks.onStatus(hitMaxSteps ? `Reached maxAgentSteps (${maxSteps}) · Summarizing...` : 'Summarizing results & next steps...');
    const wrapPrompt = hitMaxSteps
      ? `You reached the maxAgentSteps limit (${maxSteps}). Summarize what you completed, what remains unfinished, any issues encountered, and the exact next steps for the user.`
      : 'Summarize what you completed, any issues encountered, and the exact next steps for the user.';
    const wrapMsgs: ChatMessage[] = [...trimOlderToolOutputs(messages), { role: 'user', content: wrapPrompt }];
    const wrap = await client.streamChat(modelId, wrapMsgs, [], signal, callbacks.onToken, callbacks.onReasoning, options?.temperatureOverride, 512);
    if (wrap.usage) callbacks.onUsage(wrap.usage);
    if (wrap.content.trim()) {
      const wrapMsg: ChatMessage = { role: 'assistant', content: wrap.content };
      history.push(wrapMsg);
      callbacks.onAssistantTurnEnd(wrap.content);
    }
  }
  if (hitMaxSteps && !signal.aborted && !disableTools) callbacks.onMaxStepsReached?.(maxSteps);
  if (turnSnapshots.length > 0) await callbacks.onSnapshots(turnSnapshots);
  return history;
}

function safeParseArgs(raw: string): Record<string, unknown> {
  try { return JSON.parse(raw || '{}') as Record<string, unknown>; } catch { return {}; }
}
