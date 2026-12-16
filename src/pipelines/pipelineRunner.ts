import { refreshProjectPadFast } from '../infra/storage/projectPad';
import { refreshProjectIndexFast } from '../infra/storage/projectIndex';
import { DEFAULT_STREAM_BATCH_INTERVAL_MS, resolveClampedInt } from '../core/config/contextConfigTypes';
import { getRuntimeHost } from '../core/host/runtimeHost';
import * as fs from 'fs';
import * as path from 'path';
import { LMStudioClient } from '../infra/llm/client';
import { AgentMode, ChatMessage, ToolCall } from '../infra/llm/types';
import { DiffContentProvider } from '../tools/diffProvider';
import { isContinueCommand } from '../engine/modes/harness/harnessPad';
import { AgentCallbacks, runAgentLoop } from '../engine/loop/loop';
import { ActivePersona, getPersonaById } from '../personas/personas';
import { mergeStageSandboxPolicy } from './pipelinePolicy';
import { getPipelinesDirPath } from './pipelines';
import { PipelineDefinition, PipelineStage } from './pipelineTypes';
import { appendWorkLog } from '../infra/storage/scratchpad';
import { createStreamBatcher } from '../engine/loop/streamBatcher';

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

export interface PipelineCheckpoint {
  pipelineId: string;
  requestText: string;
  stageIdx: number;
  prevOutput: string;
  done: boolean;
  updatedAt: string;
}

export async function readPipelineCheckpoint(): Promise<PipelineCheckpoint | null> {
  const dir = getPipelinesDirPath();
  if (!dir) return null;
  const p = path.join(dir, '.checkpoint.json');
  try { return fs.existsSync(p) ? (JSON.parse(await fs.promises.readFile(p, 'utf8')) as PipelineCheckpoint) : null; }
  catch { return null; }
}

async function writePipelineCheckpoint(cp: PipelineCheckpoint): Promise<void> {
  const dir = getPipelinesDirPath();
  if (!dir) return;
  await fs.promises.mkdir(dir, { recursive: true });
  await fs.promises.writeFile(path.join(dir, '.checkpoint.json'), JSON.stringify(cp, null, 2) + '\n', 'utf8');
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

const findStageByState = (p: PipelineDefinition, state: string): number => p.stages.findIndex((s) => (s.state || s.id.toUpperCase()) === state);

function hasStageFailure(output: string): boolean {
  const t = output.trim();
  return Boolean(t && /\b(fail|failed|error|assertionerror|blocked by)\b/i.test(t) && !/\b0 failed\b/i.test(t));
}

export async function runCustomPipeline(host: PipelineHost, pipeline: PipelineDefinition, rawInput: string): Promise<void> {
  const existing = await readPipelineCheckpoint();
  const resuming = isContinueCommand(rawInput) && Boolean(existing && !existing.done && existing.pipelineId === pipeline.id);
  if (isContinueCommand(rawInput) && !resuming) {
    host.post({ type: 'info', message: `No unfinished checkpoint for pipeline "${pipeline.name}". Send a task prompt to start it.` });
    return;
  }

  let requestText = resuming && existing ? existing.requestText : rawInput;
  let prevOutput = resuming && existing ? existing.prevOutput : '';
  const initIdx = pipeline.stateMachine?.initialState ? Math.max(0, findStageByState(pipeline, pipeline.stateMachine.initialState)) : 0;
  let stageIdx = resuming && existing ? existing.stageIdx : initIdx;
  let retries = 0;
  let gateFeedback = '';
  const visits = new Map<string, number>();
  if (resuming) host.post({ type: 'info', message: `Resuming **${pipeline.name}** from stage ${stageIdx + 1}/${pipeline.stages.length} (${pipeline.stages[stageIdx]?.name}).` });

  while (stageIdx < pipeline.stages.length && !host.signal.aborted) {
    const stage = pipeline.stages[stageIdx];
    const stateName = stage.state || stage.id.toUpperCase();
    visits.set(stateName, (visits.get(stateName) ?? 0) + 1);
    await writePipelineCheckpoint({ pipelineId: pipeline.id, requestText, stageIdx, prevOutput, done: false, updatedAt: new Date().toISOString() });
    const persona = await buildStagePersona(stage);
    const stageMode: AgentMode = stage.sandbox?.readOnly ? 'readonly' : 'manual';
    const stageModel = persona?.model || (stage.modelTier === 'fast' && host.fastModelId ? host.fastModelId : host.modelId);
    const phaseLabel = `${pipeline.name} · ${stateName}`;
    const batcher = createStreamBatcher(host.post, resolveClampedInt(null, getRuntimeHost().getSetting<number>('streamBatchIntervalMs'), DEFAULT_STREAM_BATCH_INTERVAL_MS, 0, 250));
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
      onSnapshots: () => { /* Per-stage sandboxed execution */ },
      onUsage: () => { /* Stage-scoped */ },
      onMaxStepsReached: (limit) => { batcher.flush(); host.post({ type: 'info', message: `⚠️ [${phaseLabel}] Reached stage maxSteps (${limit}). Say **continue** to resume.` }); },
      requestApproval: host.requestApproval,
    };

    const history: ChatMessage[] = [{ role: 'user', content: renderStagePrompt(stage.prompt, requestText, prevOutput, gateFeedback) }];
    gateFeedback = '';
    try {
      await runAgentLoop(host.client, host.diffProvider, stageModel, stageMode, history, host.signal, callbacks, 'standard', persona, { maxStepsOverride: stage.sandbox?.maxSteps });
    } finally { batcher.dispose(); }
    if (host.signal.aborted) return;

    const failed = hasStageFailure(lastText);
    const tr = pipeline.stateMachine?.transitions?.[stateName];
    const targetState = failed ? tr?.onFailure : tr?.onSuccess;
    if (targetState === 'DONE') { prevOutput = lastText; break; }
    if (targetState && (!tr?.maxVisits || (visits.get(targetState) ?? 0) < tr.maxVisits)) {
      const nextIdx = findStageByState(pipeline, targetState);
      if (nextIdx >= 0) { prevOutput = lastText; retries = 0; stageIdx = nextIdx; continue; }
    }
    const maxRetries = stage.maxRetries ?? 1;
    if (failed && stage.onFailure === 'retry' && retries < maxRetries) {
      retries++; host.post({ type: 'info', message: `Retrying stage "${stage.name}" (${retries}/${maxRetries})...` }); continue;
    }
    if (failed && stage.onFailure === 'loop_prev' && stageIdx > 0 && retries < maxRetries) {
      retries++; prevOutput = lastText;
      host.post({ type: 'info', message: `Looping back from "${stage.name}" to "${pipeline.stages[stageIdx - 1].name}" (${retries}/${maxRetries})...` });
      stageIdx--; continue;
    }
    retries = 0;

    if (stage.gate === 'approval') {
      const gate = await host.requestGateApproval(`${pipeline.name} · Approve "${stage.name}"`, `Approve output from stage "${stage.name}" to continue?`, lastText.slice(0, 1200));
      if (!gate.approved) {
        if (gate.feedback) { gateFeedback = gate.feedback; continue; }
        host.post({ type: 'info', message: `Pipeline "${pipeline.name}" paused at "${stage.name}". Say **continue** to resume.` }); return;
      }
    }

    prevOutput = lastText;
    stageIdx++;
  }

  await writePipelineCheckpoint({ pipelineId: pipeline.id, requestText, stageIdx: pipeline.stages.length, prevOutput, done: true, updatedAt: new Date().toISOString() });
  await Promise.all([refreshProjectPadFast(), refreshProjectIndexFast()]);
  void appendWorkLog({ phase: 'PIPELINE', action: `Completed pipeline "${pipeline.name}" (${pipeline.stages.length} stage(s)).`, detail: `Pipeline ID: ${pipeline.id} · Outcome: Done` });
  host.post({ type: 'info', message: `Pipeline "${pipeline.name}" finished (${pipeline.stages.length} stage(s)).` });
}
