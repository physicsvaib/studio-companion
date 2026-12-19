import { DEFAULT_STREAM_BATCH_INTERVAL_MS, resolveClampedInt } from '../core/config/contextConfigTypes';
import { getRuntimeHost } from '../core/host/runtimeHost';
import { AgentCallbacks, runAgentLoop } from '../engine/loop/loop';
import { createStreamBatcher } from '../engine/loop/streamBatcher';
import { LMStudioClient } from '../infra/llm/client';
import { AgentMode, ChatMessage, ToolCall } from '../infra/llm/types';
import { ActivePersona, getPersonaById } from '../personas/personas';
import { DiffContentProvider } from '../tools/diffProvider';
import { mergeStageSandboxPolicy } from './pipelinePolicy';
import { PipelineDefinition, PipelineStage } from './pipelineTypes';

export interface PipelineHost {
  client: LMStudioClient;
  diffProvider: DiffContentProvider;
  modelId: string;
  fastModelId?: string;
  signal: AbortSignal;
  post: (msg: unknown) => void;
  requestApproval: (call: ToolCall) => Promise<boolean>;
  requestGateApproval: (title: string, question: string, preview: string) => Promise<{ approved: boolean; feedback: string }>;
}

async function buildStagePersona(stage: PipelineStage): Promise<ActivePersona | null> {
  const base = stage.persona ? await getPersonaById(stage.persona) : null;
  const mergedPolicy = mergeStageSandboxPolicy(base?.policy, stage.sandbox);
  if (!base && !mergedPolicy) return null;
  return {
    id: base?.id || `stage_${stage.id}`,
    name: base?.name || stage.name,
    prompt: base?.prompt || `You are executing stage "${stage.name}". Follow all sandbox constraints strictly.`,
    model: base?.model,
    policy: mergedPolicy,
  };
}

function renderStagePrompt(template: string, requestText: string, prevOutput: string, feedback?: string): string {
  let out = template.replace(/\{\{request\}\}/g, requestText).replace(/\{\{prev_output\}\}/g, prevOutput || '(none)');
  if (feedback) out += `\n\n[Reviewer / Gate Feedback]:\n${feedback}`;
  return out;
}

export function findStageByState(p: PipelineDefinition, state: string): number {
  return p.stages.findIndex((s) => (s.state || s.id.toUpperCase()) === state);
}

export function hasStageFailure(output: string): boolean {
  const t = output.trim();
  return Boolean(t && /\b(fail|failed|error|assertionerror|blocked by)\b/i.test(t) && !/\b0 failed\b/i.test(t));
}

export async function executePipelineStage(
  host: PipelineHost,
  pipeline: PipelineDefinition,
  stage: PipelineStage,
  stageIdx: number,
  retries: number,
  requestText: string,
  prevOutput: string,
  gateFeedback: string
): Promise<string> {
  const persona = await buildStagePersona(stage);
  const stageMode: AgentMode = stage.sandbox?.readOnly ? 'readonly' : 'manual';
  const stageModel = persona?.model || (stage.modelTier === 'fast' && host.fastModelId ? host.fastModelId : host.modelId);
  const stateName = stage.state || stage.id.toUpperCase();
  const phaseLabel = `${pipeline.name} · ${stateName}`;
  const batchInterval = resolveClampedInt(null, getRuntimeHost().getSetting<number>('streamBatchIntervalMs'), DEFAULT_STREAM_BATCH_INTERVAL_MS, 0, 250);
  const batcher = createStreamBatcher(host.post, batchInterval);
  let lastText = '';

  host.post({ type: 'expressProgress', taskIndex: stageIdx, totalTasks: pipeline.stages.length, title: `${pipeline.name} [${stateName}]: ${stage.name}${stage.persona ? ` (#${stage.persona})` : ''}`, attempt: retries + 1 });
  host.post({ type: 'info', message: `**[${stateName}] ${stage.name}** (${stageIdx + 1}/${pipeline.stages.length})${stage.persona ? ` · #${stage.persona}` : ''}: Running...` });

  const callbacks: AgentCallbacks = {
    onStatus: (s) => host.post({ type: 'agentStatus', status: `[${phaseLabel}] ${s}`, phase: stateName }),
    onReasoning: (d) => batcher.pushReasoning(d),
    onToken: (d) => batcher.pushToken(d),
    onAssistantTurnEnd: (c) => { batcher.flush(); if (c.trim()) lastText = c.trim(); host.post({ type: 'assistantTurnEnd' }); },
    onToolStart: (c, req, diff, reason, esc) => {
      batcher.flush();
      host.post({ type: 'agentStatus', status: `[${phaseLabel}] Calling ${c.function.name}...`, phase: stateName });
      host.post({ type: 'toolStart', call: c, requiresApproval: req, previewDiff: diff, guardrailReason: reason, isEscalation: esc });
    },
    onToolFinish: (id, res, diff) => host.post({ type: 'toolFinish', callId: id, result: res, diff }),
    onSnapshots: () => {},
    onUsage: () => {},
    onMaxStepsReached: (limit) => { batcher.flush(); host.post({ type: 'info', message: `⚠️ [${phaseLabel}] Reached stage maxSteps (${limit}). Say **continue** to resume.` }); },
    requestApproval: host.requestApproval,
  };

  const history: ChatMessage[] = [{ role: 'user', content: renderStagePrompt(stage.prompt, requestText, prevOutput, gateFeedback) }];
  try {
    await runAgentLoop(host.client, host.diffProvider, stageModel, stageMode, history, host.signal, callbacks, 'standard', persona, { maxStepsOverride: stage.sandbox?.maxSteps });
  } finally {
    batcher.dispose();
  }
  return lastText;
}
