import {
  HarnessCheckpoint, HarnessStage, parseHarnessDevTickets,
  parseHarnessTesterIds, readHarnessFile, writeHarnessFile,
} from './harnessPad';
import {
  buildArchitectPrompt, buildPmPrompt, buildQaPlanPrompt, buildQaSegmentPrompt,
} from './harnessPrompts';
import { parseHarnessSegments } from './harnessSegments';
import { HarnessHost, emitHarnessStage } from './harnessStageHost';

const STAGE_ORDER: HarnessStage[] = ['project_map', 'pm', 'gate1', 'qa_plan', 'architect', 'gate2', 'qa_segment', 'dev', 'qa', 'done'];
const stageAtLeast = (cur: HarnessStage, target: HarnessStage) => STAGE_ORDER.indexOf(cur) >= STAGE_ORDER.indexOf(target);

export type RunStageFn = (personaId: string, prompt: string, phaseLabel: string) => Promise<string>;
export type SaveCpFn = (patch: Partial<HarnessCheckpoint>) => Promise<void>;

async function runPmAndGate1(
  host: HarnessHost, cp: HarnessCheckpoint, extraContext: string, runStage: RunStageFn, saveCp: SaveCpFn
): Promise<boolean> {
  if (stageAtLeast(cp.stage, 'qa_plan')) return true;
  let pmFeedback = '';
  for (let rev = 0; rev < 3 && !host.signal.aborted; rev++) {
    const existingPrd = (await readHarnessFile('01_prd.md')).trim();
    if (rev > 0 || cp.stage !== 'gate1' || !existingPrd) {
      await saveCp({ stage: 'pm' });
      emitHarnessStage(host, 1, 'PM (#product_manager)', 'Drafting PRD & acceptance criteria into 01_prd.md...', rev + 1);
      const pmOut = await runStage('product_manager', buildPmPrompt(cp.requestText, pmFeedback, extraContext), 'PM · Drafting PRD');
      if (!(await readHarnessFile('01_prd.md')).trim()) await writeHarnessFile('01_prd.md', pmOut);
      await saveCp({ stage: 'gate1' });
    }
    if (host.signal.aborted) return false;
    const prd = (await readHarnessFile('01_prd.md')).trim();
    if (!prd) { pmFeedback = 'Write a complete PRD with goals, scope, and acceptance criteria into 01_prd.md.'; continue; }
    host.post({ type: 'agentStatus', status: 'Manager: Waiting for Gate 1 PRD approval...', phase: 'HARNESS' });
    const gate1 = await host.requestGateApproval('Harness Gate 1 · Approve PRD', 'Manager: Review the PRD before QA & Architecture planning.', prd.slice(0, 1200));
    if (gate1.approved) break;
    if (gate1.skipped) { host.post({ type: 'info', message: 'Harness paused at Gate 1. Say **continue** anytime to resume from Gate 1.' }); return false; }
    pmFeedback = gate1.feedback || 'Refine requirements and clarify acceptance criteria.';
    await saveCp({ stage: 'pm' });
  }
  if (host.signal.aborted || !(await readHarnessFile('01_prd.md')).trim()) return false;
  await saveCp({ stage: 'qa_plan' });
  return true;
}

export async function runHarnessPlanningStages(
  host: HarnessHost, cp: HarnessCheckpoint, projectIndex: string, extraContext: string, runStage: RunStageFn, saveCp: SaveCpFn
): Promise<{ prdText: string; qaPlanText: string; contractsText: string } | null> {
  if (!(await runPmAndGate1(host, cp, extraContext, runStage, saveCp))) return null;
  const prdText = await readHarnessFile('01_prd.md');
  if (!stageAtLeast(cp.stage, 'architect')) {
    emitHarnessStage(host, 2, 'QA Manager (#qa_manager)', 'Planning test cases & verification matrix in 02_qa_plan.md...');
    const qaOut = await runStage('qa_manager', buildQaPlanPrompt(prdText), 'QA Manager · Test Plan');
    if (!(await readHarnessFile('02_qa_plan.md')).trim()) await writeHarnessFile('02_qa_plan.md', qaOut);
    if (host.signal.aborted) return null;
    await saveCp({ stage: 'architect' });
  }
  const qaPlanText = await readHarnessFile('02_qa_plan.md');
  if (!stageAtLeast(cp.stage, 'gate2')) {
    emitHarnessStage(host, 3, 'Architect (#architect)', 'Designing living architecture & contracts in 03_architecture.md / 03_contracts.md...');
    const archOut = await runStage('architect', buildArchitectPrompt(prdText, qaPlanText, projectIndex), 'Architect · Designing');
    if (!(await readHarnessFile('03_architecture.md')).trim()) await writeHarnessFile('03_architecture.md', archOut);
    if (host.signal.aborted) return null;
    await saveCp({ stage: 'gate2' });
  }
  const archText = (await readHarnessFile('03_architecture.md')).trim();
  if (!archText) { host.post({ type: 'error', message: 'Architect did not produce 03_architecture.md; stopping before Gate 2.' }); return null; }
  const contractsText = (await readHarnessFile('03_contracts.md')).trim() || archText;
  if (!stageAtLeast(cp.stage, 'qa_segment')) {
    host.post({ type: 'agentStatus', status: 'Manager: Waiting for Gate 2 Architecture & QA approval...', phase: 'HARNESS' });
    const gate2 = await host.requestGateApproval('Harness Gate 2 · Approve Architecture & QA Plan', 'Manager: Approve overall architecture & QA plan to start QA segmentation?', `${archText.slice(0, 800)}\n\n---\n${qaPlanText.slice(0, 600)}`);
    if (!gate2.approved || host.signal.aborted) { host.post({ type: 'info', message: 'Harness paused at Gate 2. Say **continue** anytime to resume from Gate 2.' }); return null; }
    await saveCp({ stage: 'qa_segment' });
  }
  if (!stageAtLeast(cp.stage, 'dev')) {
    emitHarnessStage(host, 3, 'QA (#qa_manager) · Segmenting', 'Finding smallest working slice first in 03_segments.md...');
    let segOut = await runStage('qa_manager', buildQaSegmentPrompt(prdText, qaPlanText, archText, contractsText), 'QA · Segmenting');
    if (!(await readHarnessFile('03_segments.md')).trim()) await writeHarnessFile('03_segments.md', segOut);
    const defaultTester = parseHarnessTesterIds(qaPlanText)[0] || 'unit_tester';
    const beforeSeg = await readHarnessFile('03_segments.md');
    const parsedSegs = parseHarnessSegments(beforeSeg, parseHarnessDevTickets(contractsText), defaultTester);
    if (parsedSegs.confused && host.requestSegmentEscalation) {
      const dec = await host.requestSegmentEscalation('QA Clarification · Which Small Slice First?', parsedSegs.question || 'QA needs your input on which small feature segment to build first.', parsedSegs.options.length ? parsedSegs.options : ['Start with minimal core flow', 'Start with data model & tests']);
      if (dec.action === 'stop' || host.signal.aborted) return null;
      segOut = await runStage('qa_manager', buildQaSegmentPrompt(prdText, qaPlanText, archText, contractsText, dec.guidance), 'QA · Re-segmenting');
      if ((await readHarnessFile('03_segments.md')) === beforeSeg && segOut.trim()) await writeHarnessFile('03_segments.md', segOut);
    }
    if (host.signal.aborted) return null;
    await saveCp({ stage: 'dev' });
  }
  return { prdText, qaPlanText, contractsText };
}
