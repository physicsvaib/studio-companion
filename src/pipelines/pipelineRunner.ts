import { isContinueCommand } from '../engine/modes/harness/harnessPad';
import { refreshProjectIndexFast } from '../infra/storage/projectIndex';
import { refreshProjectPadFast } from '../infra/storage/projectPad';
import { appendWorkLog } from '../infra/storage/scratchpad';
import { PipelineCheckpoint, readPipelineCheckpoint, writePipelineCheckpoint } from './pipelineCheckpoint';
import { PipelineHost, executePipelineStage, findStageByState, hasStageFailure } from './pipelineStageRunner';
import { PipelineDefinition } from './pipelineTypes';

export { PipelineCheckpoint, PipelineHost, readPipelineCheckpoint };

interface LoopState {
  stageIdx: number;
  prevOutput: string;
  retries: number;
  gateFeedback: string;
}

function resolveStateTransition(
  pipeline: PipelineDefinition,
  stateName: string,
  failed: boolean,
  visits: Map<string, number>
): { done?: boolean; nextIdx?: number } {
  const tr = pipeline.stateMachine?.transitions?.[stateName];
  const target = failed ? tr?.onFailure : tr?.onSuccess;
  if (target === 'DONE') return { done: true };
  if (!target) return {};
  if (tr?.maxVisits && (visits.get(target) ?? 0) >= tr.maxVisits) return {};
  const nextIdx = findStageByState(pipeline, target);
  return nextIdx >= 0 ? { nextIdx } : {};
}

export async function runCustomPipeline(host: PipelineHost, pipeline: PipelineDefinition, rawInput: string): Promise<void> {
  const existing = await readPipelineCheckpoint();
  const resuming = isContinueCommand(rawInput) && Boolean(existing && !existing.done && existing.pipelineId === pipeline.id);
  if (isContinueCommand(rawInput) && !resuming) {
    host.post({ type: 'info', message: `No unfinished checkpoint for pipeline "${pipeline.name}". Send a task prompt to start it.` });
    return;
  }

  const requestText = resuming && existing ? existing.requestText : rawInput;
  const initIdx = pipeline.stateMachine?.initialState ? Math.max(0, findStageByState(pipeline, pipeline.stateMachine.initialState)) : 0;
  const state: LoopState = {
    stageIdx: resuming && existing ? existing.stageIdx : initIdx,
    prevOutput: resuming && existing ? existing.prevOutput : '',
    retries: 0,
    gateFeedback: '',
  };
  const visits = new Map<string, number>();
  if (resuming) host.post({ type: 'info', message: `Resuming **${pipeline.name}** from stage ${state.stageIdx + 1}/${pipeline.stages.length} (${pipeline.stages[state.stageIdx]?.name}).` });

  while (state.stageIdx < pipeline.stages.length && !host.signal.aborted) {
    const stage = pipeline.stages[state.stageIdx];
    const stateName = stage.state || stage.id.toUpperCase();
    visits.set(stateName, (visits.get(stateName) ?? 0) + 1);
    await writePipelineCheckpoint({ pipelineId: pipeline.id, requestText, stageIdx: state.stageIdx, prevOutput: state.prevOutput, done: false, updatedAt: new Date().toISOString() });

    const feedback = state.gateFeedback;
    state.gateFeedback = '';
    const lastText = await executePipelineStage(host, pipeline, stage, state.stageIdx, state.retries, requestText, state.prevOutput, feedback);
    if (host.signal.aborted) return;

    const failed = hasStageFailure(lastText);
    const transition = resolveStateTransition(pipeline, stateName, failed, visits);
    if (transition.done) { state.prevOutput = lastText; break; }
    if (transition.nextIdx !== undefined) { state.prevOutput = lastText; state.retries = 0; state.stageIdx = transition.nextIdx; continue; }

    const maxRetries = stage.maxRetries ?? 1;
    if (failed && stage.onFailure === 'retry' && state.retries < maxRetries) {
      state.retries++;
      host.post({ type: 'info', message: `Retrying stage "${stage.name}" (${state.retries}/${maxRetries})...` });
      continue;
    }
    if (failed && stage.onFailure === 'loop_prev' && state.stageIdx > 0 && state.retries < maxRetries) {
      state.retries++;
      state.prevOutput = lastText;
      host.post({ type: 'info', message: `Looping back from "${stage.name}" to "${pipeline.stages[state.stageIdx - 1].name}" (${state.retries}/${maxRetries})...` });
      state.stageIdx--;
      continue;
    }
    state.retries = 0;

    if (stage.gate === 'approval') {
      const gate = await host.requestGateApproval(`${pipeline.name} · Approve "${stage.name}"`, `Approve output from stage "${stage.name}" to continue?`, lastText.slice(0, 1200));
      if (!gate.approved) {
        if (gate.feedback) { state.gateFeedback = gate.feedback; continue; }
        host.post({ type: 'info', message: `Pipeline "${pipeline.name}" paused at "${stage.name}". Say **continue** to resume.` });
        return;
      }
    }
    state.prevOutput = lastText;
    state.stageIdx++;
  }

  await writePipelineCheckpoint({ pipelineId: pipeline.id, requestText, stageIdx: pipeline.stages.length, prevOutput: state.prevOutput, done: true, updatedAt: new Date().toISOString() });
  await Promise.all([refreshProjectPadFast(), refreshProjectIndexFast()]);
  void appendWorkLog({ phase: 'PIPELINE', action: `Completed pipeline "${pipeline.name}" (${pipeline.stages.length} stage(s)).`, detail: `Pipeline ID: ${pipeline.id} · Outcome: Done` });
  host.post({ type: 'info', message: `Pipeline "${pipeline.name}" finished (${pipeline.stages.length} stage(s)).` });
}
