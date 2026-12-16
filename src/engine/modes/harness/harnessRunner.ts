import { DEFAULT_STREAM_BATCH_INTERVAL_MS, resolveClampedInt } from '../../../core/config/contextConfigTypes';
import { getRuntimeHost } from '../../../core/host/runtimeHost';
import { LMStudioClient } from '../../../infra/llm/client';
import { ChatMessage, ToolCall } from '../../../infra/llm/types';
import { DiffContentProvider } from '../../../tools/diffProvider';
import { FileSnapshot } from '../../../tools/tools';
import { ensureProjectPadReady, refreshProjectPadFast } from '../../../infra/storage/projectPad';
import { refreshProjectIndexFast } from '../../../infra/storage/projectIndex';
import { appendWorkLog } from '../../../infra/storage/scratchpad';
import { getPersonaById } from '../../../personas/personas';
import { AgentCallbacks, runAgentLoop } from '../../loop/loop';
import { logInfo } from '../../../core/logging/logger';
import { withSpan } from '../../../core/logging/tracer';
import { createStreamBatcher } from '../../loop/streamBatcher';
import {
  HarnessCheckpoint, HarnessStage, clearHarnessFiles, isContinueCommand,
  parseHarnessDevTickets, parseHarnessTesterIds, readHarnessCheckpoint,
  readHarnessFile, writeHarnessCheckpoint, writeHarnessFile,
} from './harnessPad';
import {
  buildArchitectPrompt, buildPmPrompt, buildQaPlanPrompt, buildQaSegmentPrompt,
} from './harnessPrompts';
import { parseHarnessSegments } from './harnessSegments';
import { runHarnessSegmentsLoop } from './harnessSegmentLoop';

export interface HarnessHost {
  client: LMStudioClient;
  diffProvider: DiffContentProvider;
  modelId: string;
  signal: AbortSignal;
  post: (msg: unknown) => void;
  onSnapshots?: (snapshots: FileSnapshot[]) => Promise<void> | void;
  requestApproval: (call: ToolCall) => Promise<boolean>;
  requestGateApproval: (title: string, question: string, preview: string) => Promise<{ approved: boolean; feedback: string }>;
  requestSegmentEscalation?: (title: string, question: string, options: string[]) => Promise<{ action: 'retry' | 'skip' | 'stop'; guidance: string }>;
}

const STAGE_ORDER: HarnessStage[] = ['project_map', 'pm', 'gate1', 'qa_plan', 'architect', 'gate2', 'qa_segment', 'dev', 'qa', 'done'];
const stageAtLeast = (cur: HarnessStage, target: HarnessStage) => STAGE_ORDER.indexOf(cur) >= STAGE_ORDER.indexOf(target);

function emitStage(host: HarnessHost, idx: number, title: string, detail: string, attempt = 1) {
  logInfo('Harness', `stage="${title}" detail="${detail}" attempt=${attempt}`);
  host.post({ type: 'expressProgress', taskIndex: idx, totalTasks: 6, title, attempt });
  host.post({ type: 'agentStatus', status: `${title} — ${detail}`, phase: 'HARNESS' });
  host.post({ type: 'info', message: `**${title}**: ${detail}` });
}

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
  const callbacks: AgentCallbacks = {
    onStatus: (s) => host.post({ type: 'agentStatus', status: `[${phaseLabel}] ${s}`, phase: 'HARNESS' }),
    onReasoning: (d) => batcher.pushReasoning(d),
    onToken: (d) => batcher.pushToken(d),
    onAssistantTurnEnd: (c) => { batcher.flush(); if (c.trim()) lastText = c.trim(); host.post({ type: 'assistantTurnEnd' }); },
    onToolStart: (c, req, diff, reason, esc) => {
      batcher.flush();
      host.post({ type: 'agentStatus', status: `[${phaseLabel}] Calling ${c.function.name}...`, phase: 'HARNESS' });
      host.post({ type: 'toolStart', call: c, requiresApproval: req, previewDiff: diff, guardrailReason: reason, isEscalation: esc });
    },
    onToolOutput: (id, chunk) => batcher.pushToolOutput(id, chunk),
    onToolFinish: (id, res, diff) => { batcher.flush(); host.post({ type: 'toolFinish', callId: id, result: res, diff }); },
    onSnapshots: (snaps) => { onSegSnapshots?.(snaps); return host.onSnapshots?.(snaps); },
    onUsage: () => {},
    onMaxStepsReached: (limit) => { batcher.flush(); host.post({ type: 'info', message: `⚠️ [${phaseLabel}] Hit maxAgentSteps (${limit}). Say **continue** to resume from this checkpoint.` }); },
    requestApproval: host.requestApproval,
  };
  try {
    await withSpan('harness.stage', { phase: phaseLabel, persona: personaId, model: persona?.model || host.modelId }, () => runAgentLoop(host.client, host.diffProvider, persona?.model || host.modelId, 'harness', [{ role: 'user', content: prompt } as ChatMessage], host.signal, callbacks, 'standard', persona));
  } finally { batcher.dispose(); }
  return lastText;
}

export async function runHarnessWorkflow(host: HarnessHost, rawInput: string, extraContext = ''): Promise<void> {
  const existingCp = await readHarnessCheckpoint();
  const resuming = isContinueCommand(rawInput) && Boolean(existingCp && existingCp.stage !== 'done');
  if (isContinueCommand(rawInput) && !resuming) {
    host.post({ type: 'info', message: 'No unfinished Harness checkpoint found to continue. Send a task prompt to start a new Harness run.' });
    return;
  }
  let cp: HarnessCheckpoint = resuming && existingCp
    ? existingCp
    : { requestText: rawInput, stage: 'project_map', completedDevTickets: 0, completedSegments: 0, completedTesters: [], updatedAt: new Date().toISOString() };
  const saveCp = (patch: Partial<HarnessCheckpoint>) => { cp = { ...cp, ...patch, updatedAt: new Date().toISOString() }; return writeHarnessCheckpoint(cp); };
  if (resuming) host.post({ type: 'info', message: `Resuming Harness from checkpoint **${cp.stage}** (Segments done: ${cp.completedSegments ?? cp.completedDevTickets}).` });
  else { await clearHarnessFiles(); await writeHarnessFile('00_request.md', `# User Request\n\n${cp.requestText}`); await saveCp({ stage: 'project_map' }); }

  emitStage(host, 0, 'Manager · Project Map', 'Scanning workspace & updating project_pad map...');
  const projectIndex = await ensureProjectPadReady(host.client, host.modelId, (s) => host.post({ type: 'agentStatus', status: `Manager: ${s}`, phase: 'HARNESS' }), host.signal);
  if (host.signal.aborted) return;

  if (!stageAtLeast(cp.stage, 'qa_plan')) {
    await saveCp({ stage: 'pm' });
    let pmFeedback = '';
    for (let rev = 0; rev < 3 && !host.signal.aborted; rev++) {
      if (cp.stage === 'pm' || rev > 0) {
        emitStage(host, 1, 'PM (#product_manager)', 'Drafting PRD & acceptance criteria into 01_prd.md...', rev + 1);
        const pmOut = await runPersonaStage(host, 'product_manager', buildPmPrompt(cp.requestText, pmFeedback, extraContext), 'PM · Drafting PRD');
        if (!(await readHarnessFile('01_prd.md'))) await writeHarnessFile('01_prd.md', pmOut);
        await saveCp({ stage: 'gate1' });
      }
      if (host.signal.aborted) return;
      const prd = await readHarnessFile('01_prd.md');
      host.post({ type: 'agentStatus', status: 'Manager: Waiting for Gate 1 PRD approval...', phase: 'HARNESS' });
      const gate1 = await host.requestGateApproval('Harness Gate 1 · Approve PRD', 'Manager: Review the PRD before QA & Architecture planning.', prd.slice(0, 1200));
      if (gate1.approved) break;
      pmFeedback = gate1.feedback || 'Refine requirements and clarify acceptance criteria.';
      await saveCp({ stage: 'pm' });
    }
    if (host.signal.aborted) return;
    await saveCp({ stage: 'qa_plan' });
  }
  const prdText = await readHarnessFile('01_prd.md');
  if (!stageAtLeast(cp.stage, 'architect')) {
    emitStage(host, 2, 'QA Manager (#qa_manager)', 'Planning test cases & verification matrix in 02_qa_plan.md...');
    const qaOut = await runPersonaStage(host, 'qa_manager', buildQaPlanPrompt(prdText), 'QA Manager · Test Plan');
    if (!(await readHarnessFile('02_qa_plan.md'))) await writeHarnessFile('02_qa_plan.md', qaOut);
    if (host.signal.aborted) return;
    await saveCp({ stage: 'architect' });
  }
  const qaPlanText = await readHarnessFile('02_qa_plan.md');
  if (!stageAtLeast(cp.stage, 'gate2')) {
    emitStage(host, 3, 'Architect (#architect)', 'Designing living architecture & contracts in 03_architecture.md / 03_contracts.md...');
    const archOut = await runPersonaStage(host, 'architect', buildArchitectPrompt(prdText, qaPlanText, projectIndex), 'Architect · Designing');
    if (!(await readHarnessFile('03_architecture.md'))) await writeHarnessFile('03_architecture.md', archOut);
    if (host.signal.aborted) return;
    await saveCp({ stage: 'gate2' });
  }
  const archText = await readHarnessFile('03_architecture.md');
  const contractsText = (await readHarnessFile('03_contracts.md')) || archText;
  if (!stageAtLeast(cp.stage, 'qa_segment')) {
    host.post({ type: 'agentStatus', status: 'Manager: Waiting for Gate 2 Architecture & QA approval...', phase: 'HARNESS' });
    const gate2 = await host.requestGateApproval('Harness Gate 2 · Approve Architecture & QA Plan', 'Manager: Approve overall architecture & QA plan to start QA segmentation?', `${archText.slice(0, 800)}\n\n---\n${qaPlanText.slice(0, 600)}`);
    if (!gate2.approved || host.signal.aborted) { host.post({ type: 'info', message: 'Harness paused at Gate 2. Say **continue** anytime to resume from Gate 2.' }); return; }
    await saveCp({ stage: 'qa_segment' });
  }
  if (!stageAtLeast(cp.stage, 'dev')) {
    emitStage(host, 3, 'QA (#qa_manager) · Segmenting', 'Finding smallest working slice first in 03_segments.md...');
    let segOut = await runPersonaStage(host, 'qa_manager', buildQaSegmentPrompt(prdText, qaPlanText, archText, contractsText), 'QA · Segmenting');
    if (!(await readHarnessFile('03_segments.md'))) await writeHarnessFile('03_segments.md', segOut);
    const defaultTester = parseHarnessTesterIds(qaPlanText)[0] || 'unit_tester';
    const parsedSegs = parseHarnessSegments(await readHarnessFile('03_segments.md'), parseHarnessDevTickets(contractsText), defaultTester);
    if (parsedSegs.confused && host.requestSegmentEscalation) {
      const dec = await host.requestSegmentEscalation('QA Clarification · Which Small Slice First?', parsedSegs.question || 'QA needs your input on which small feature segment to build first.', parsedSegs.options.length ? parsedSegs.options : ['Start with minimal core flow', 'Start with data model & tests']);
      if (dec.action === 'stop' || host.signal.aborted) return;
      segOut = await runPersonaStage(host, 'qa_manager', buildQaSegmentPrompt(prdText, qaPlanText, archText, contractsText, dec.guidance), 'QA · Re-segmenting');
      await writeHarnessFile('03_segments.md', segOut);
    }
    if (host.signal.aborted) return;
    await saveCp({ stage: 'dev' });
  }

  const defaultTester = parseHarnessTesterIds(qaPlanText)[0] || 'unit_tester';
  const segPlan = parseHarnessSegments(await readHarnessFile('03_segments.md'), parseHarnessDevTickets(contractsText), defaultTester);
  const startSeg = cp.completedSegments ?? cp.completedDevTickets ?? 0;
  const fallbackEsc = async (_t: string, q: string) => ({ action: 'stop' as const, guidance: q });
  const ok = await runHarnessSegmentsLoop({
    signal: host.signal, emitStage: (i, t, d, a) => emitStage(host, i, t, d, a), post: host.post,
    runStage: (p, pr, ph, cb) => runPersonaStage(host, p, pr, ph, cb), saveCp,
    requestSegmentEscalation: host.requestSegmentEscalation ?? fallbackEsc,
  }, segPlan.segments, startSeg, prdText, qaPlanText);
  if (!ok || host.signal.aborted) return;

  await saveCp({ stage: 'done' });
  await Promise.all([refreshProjectPadFast(), refreshProjectIndexFast()]);
  void appendWorkLog({ phase: 'HARNESS', action: `Completed Harness workflow: ${cp.requestText.slice(0, 80)}`, detail: `Segments: ${segPlan.segments.length}` });
  host.post({ type: 'info', message: `Harness Mode completed: ${segPlan.segments.length} incremental segment(s) implemented & verified.` });
}
