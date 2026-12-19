import { DEFAULT_STREAM_BATCH_INTERVAL_MS, resolveClampedInt } from '../../../core/config/contextConfigTypes';
import { getRuntimeHost } from '../../../core/host/runtimeHost';
import { ChatMessage } from '../../../infra/llm/types';
import { FileSnapshot } from '../../../tools/tools';
import { ensureProjectPadReady, refreshProjectPadFast } from '../../../infra/storage/projectPad';
import { refreshProjectIndexFast } from '../../../infra/storage/projectIndex';
import { appendWorkLog } from '../../../infra/storage/scratchpad';
import { getPersonaById } from '../../../personas/personas';
import { runAgentLoop } from '../../loop/loop';
import { withSpan } from '../../../core/logging/tracer';
import { createStreamBatcher } from '../../loop/streamBatcher';
import {
  HarnessCheckpoint, clearHarnessFiles, isContinueCommand,
  parseHarnessDevTickets, parseHarnessTesterIds, readHarnessCheckpoint,
  readHarnessFile, writeHarnessCheckpoint, writeHarnessFile,
} from './harnessPad';
import { parseHarnessSegments } from './harnessSegments';
import { runHarnessSegmentsLoop } from './harnessSegmentLoop';
import { HarnessHost, createHarnessCallbacks, emitHarnessStage } from './harnessStageHost';
import { runHarnessPlanningStages } from './harnessPlanning';

export type { HarnessHost } from './harnessStageHost';

async function runPersonaStage(
  host: HarnessHost,
  personaId: string,
  prompt: string,
  phaseLabel: string,
  onSegSnapshots?: (snaps: FileSnapshot[]) => void
): Promise<string> {
  const persona = await getPersonaById(personaId);
  const batcher = createStreamBatcher(host.post, resolveClampedInt(null, getRuntimeHost().getSetting<number>('streamBatchIntervalMs'), DEFAULT_STREAM_BATCH_INTERVAL_MS, 0, 250));
  let lastText = '';
  const callbacks = createHarnessCallbacks(host, phaseLabel, batcher, (t) => { lastText = t; }, onSegSnapshots);
  try {
    await withSpan('harness.stage', { phase: phaseLabel, persona: personaId, model: persona?.model || host.modelId }, () => runAgentLoop(host.client, host.diffProvider, persona?.model || host.modelId, 'harness', [{ role: 'user', content: prompt } as ChatMessage], host.signal, callbacks, 'standard', persona));
  } finally { batcher.dispose(); }
  return lastText;
}

export async function runHarnessWorkflow(host: HarnessHost, rawInput: string, extraContext = ''): Promise<boolean> {
  const existingCp = await readHarnessCheckpoint();
  const resuming = isContinueCommand(rawInput) && Boolean(existingCp && existingCp.stage !== 'done');
  if (isContinueCommand(rawInput) && !resuming) {
    host.post({ type: 'info', message: 'No unfinished Harness checkpoint found to continue. Send a task prompt to start a new Harness run.' });
    return false;
  }
  let cp: HarnessCheckpoint = resuming && existingCp
    ? existingCp
    : { requestText: rawInput, stage: 'project_map', completedDevTickets: 0, completedSegments: 0, completedTesters: [], updatedAt: new Date().toISOString() };
  const saveCp = (patch: Partial<HarnessCheckpoint>) => { cp = { ...cp, ...patch, updatedAt: new Date().toISOString() }; return writeHarnessCheckpoint(cp); };
  if (resuming) host.post({ type: 'info', message: `Resuming Harness from checkpoint **${cp.stage}** (Segments done: ${cp.completedSegments ?? cp.completedDevTickets}).` });
  else { await clearHarnessFiles(); await writeHarnessFile('00_request.md', `# User Request\n\n${cp.requestText}`); await saveCp({ stage: 'project_map' }); }

  emitHarnessStage(host, 0, 'Manager · Project Map', 'Scanning workspace & updating project_pad map...');
  const projectIndex = await ensureProjectPadReady(host.client, host.modelId, (s) => host.post({ type: 'agentStatus', status: `Manager: ${s}`, phase: 'HARNESS' }), host.signal);
  if (host.signal.aborted) return false;

  const runStage = (p: string, pr: string, ph: string, cb?: (snaps: FileSnapshot[]) => void) => runPersonaStage(host, p, pr, ph, cb);
  const planned = await runHarnessPlanningStages(host, cp, projectIndex, extraContext, runStage, saveCp);
  if (!planned || host.signal.aborted) return false;

  const { prdText, qaPlanText, contractsText } = planned;
  const defaultTester = parseHarnessTesterIds(qaPlanText)[0] || 'unit_tester';
  const segPlan = parseHarnessSegments(await readHarnessFile('03_segments.md'), parseHarnessDevTickets(contractsText), defaultTester);
  const startSeg = cp.completedSegments ?? cp.completedDevTickets ?? 0;
  const fallbackEsc = async (_t: string, q: string) => ({ action: 'stop' as const, guidance: q });
  const ok = await runHarnessSegmentsLoop({
    signal: host.signal, emitStage: (i, t, d, a) => emitHarnessStage(host, i, t, d, a), post: host.post,
    runStage, saveCp, requestSegmentEscalation: host.requestSegmentEscalation ?? fallbackEsc,
  }, segPlan.segments, startSeg, prdText, qaPlanText);
  if (!ok || host.signal.aborted) return false;

  await saveCp({ stage: 'done' });
  await Promise.all([refreshProjectPadFast(), refreshProjectIndexFast()]);
  void appendWorkLog({ phase: 'HARNESS', action: `Completed Harness workflow: ${cp.requestText.slice(0, 80)}`, detail: `Segments: ${segPlan.segments.length}, lastStage: qa_segment->done` });
  host.post({ type: 'info', message: `Harness Mode completed: ${segPlan.segments.length} incremental segment(s) implemented & verified.` });
  return true;
}
