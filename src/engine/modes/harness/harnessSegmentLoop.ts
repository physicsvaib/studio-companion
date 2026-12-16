import { FileSnapshot, revertSnapshots } from '../../../tools/tools';
import { appendWorkLog } from '../../../infra/storage/scratchpad';
import {
  HarnessCheckpoint, appendHarnessReceipt, didTesterReportFailure, readHarnessFile,
} from './harnessPad';
import {
  buildDevTicketPrompt, buildSegmentRescuePrompt, buildTesterPrompt,
} from './harnessPrompts';
import { HarnessSegment } from './harnessSegments';

export interface SegmentLoopDeps {
  signal: AbortSignal;
  emitStage: (idx: number, title: string, detail: string, attempt?: number) => void;
  post: (msg: unknown) => void;
  runStage: (
    personaId: string,
    prompt: string,
    phaseLabel: string,
    onSegSnapshots?: (snaps: FileSnapshot[]) => void
  ) => Promise<string>;
  saveCp: (patch: Partial<HarnessCheckpoint>) => Promise<void>;
  requestSegmentEscalation: (
    title: string,
    question: string,
    options: string[]
  ) => Promise<{ action: 'retry' | 'skip' | 'stop'; guidance: string }>;
}

async function runSingleSegmentAttempt(
  deps: SegmentLoopDeps,
  seg: HarnessSegment,
  idx: number,
  total: number,
  prdText: string,
  qaPlanText: string,
  archText: string,
  contractsText: string,
  extraGuidance = ''
): Promise<{ passed: boolean; lastFailure: string; snapshots: FileSnapshot[] }> {
  const segSnapshots: FileSnapshot[] = [];
  const trackSnaps = (snaps: FileSnapshot[]) => { segSnapshots.push(...snaps); };

  deps.emitStage(4, `Tester (#${seg.testerId}) · Segment ${idx + 1}/${total}`, `Writing incremental tests for: ${seg.title}`);
  await deps.runStage(
    seg.testerId,
    buildTesterPrompt(seg.testerId, prdText, qaPlanText, contractsText, seg, false),
    `Test ${idx + 1}/${total} · #${seg.testerId}`,
    trackSnaps
  );
  if (deps.signal.aborted) return { passed: false, lastFailure: 'Aborted', snapshots: segSnapshots };

  let lastFailure = '';
  for (let iter = 1; iter <= 2 && !deps.signal.aborted; iter++) {
    deps.emitStage(4, `Dev (#${seg.personaId}) · Segment ${idx + 1}/${total}`, `${iter > 1 ? 'Iterating on' : 'Implementing'}: ${seg.title}`, iter);
    const devOut = await deps.runStage(
      seg.personaId,
      buildDevTicketPrompt({ personaId: seg.personaId, title: seg.title, targetFiles: seg.targetFiles }, prdText, archText, contractsText, [extraGuidance, lastFailure].filter(Boolean).join('\n\n') || undefined),
      `Dev ${idx + 1}/${total} · #${seg.personaId}`,
      trackSnaps
    );
    await appendHarnessReceipt('04_dev_receipts.md', `## ${seg.id} (${seg.personaId}, iter ${iter}): ${seg.title}\n${devOut.slice(0, 450)}`);
    if (deps.signal.aborted) return { passed: false, lastFailure: 'Aborted', snapshots: segSnapshots };

    deps.emitStage(5, `QA (#${seg.testerId}) · Segment ${idx + 1}/${total}`, `Verifying segment (iter ${iter}/2)...`, iter);
    const testOut = await deps.runStage(
      seg.testerId,
      buildTesterPrompt(seg.testerId, prdText, qaPlanText, contractsText, seg, true),
      `Verify ${idx + 1}/${total} · #${seg.testerId}`,
      trackSnaps
    );
    await appendHarnessReceipt('05_qa_report.md', `## ${seg.id} (${seg.testerId}, iter ${iter})\n${testOut.slice(0, 500)}`);
    if (!didTesterReportFailure(testOut)) return { passed: true, lastFailure: '', snapshots: segSnapshots };
    lastFailure = testOut.slice(0, 1200);
  }
  return { passed: false, lastFailure, snapshots: segSnapshots };
}

export async function runHarnessSegmentsLoop(
  deps: SegmentLoopDeps,
  segments: HarnessSegment[],
  startIdx: number,
  prdText: string,
  qaPlanText: string
): Promise<boolean> {
  for (let i = startIdx; i < segments.length; i++) {
    if (deps.signal.aborted) return false;
    const seg = segments[i];
    let humanGuidance = '';
    let completed = false;

    while (!completed && !deps.signal.aborted) {
      let archText = await readHarnessFile('03_architecture.md');
      let contractsText = (await readHarnessFile('03_contracts.md')) || archText;

      const first = await runSingleSegmentAttempt(deps, seg, i, segments.length, prdText, qaPlanText, archText, contractsText, humanGuidance);
      if (deps.signal.aborted) return false;
      if (first.passed) { completed = true; break; }

      const rolled1 = first.snapshots.length ? await revertSnapshots(first.snapshots) : 0;
      deps.post({ type: 'info', message: `Rolled back segment "${seg.title}" (${rolled1} file(s)) after failure; consulting Architect & QA...` });

      deps.emitStage(3, `Architect & QA · Rescue ${i + 1}/${segments.length}`, `Adjusting architecture/approach for: ${seg.title}`);
      const rescueAdvice = await deps.runStage('architect', buildSegmentRescuePrompt(seg, first.lastFailure, prdText, archText), `Rescue · ${seg.id}`);
      if (deps.signal.aborted) return false;

      archText = await readHarnessFile('03_architecture.md');
      contractsText = (await readHarnessFile('03_contracts.md')) || archText;
      const rescue = await runSingleSegmentAttempt(deps, seg, i, segments.length, prdText, qaPlanText, archText, contractsText, `Architect/QA Rescue Guidance:\n${rescueAdvice.slice(0, 1200)}`);
      if (deps.signal.aborted) return false;
      if (rescue.passed) { completed = true; break; }

      const rolled2 = rescue.snapshots.length ? await revertSnapshots(rescue.snapshots) : 0;
      const esc = await deps.requestSegmentEscalation(
        `Harness Escalation · Segment ${i + 1}/${segments.length}`,
        `Rolled back segment "${seg.title}" (${rolled2} file(s)).\n\nTarget Files: ${seg.targetFiles.join(', ') || 'unspecified'}\nAcceptance: ${seg.acceptance}\n\nWhat seems right (Architect/QA):\n${rescueAdvice.slice(0, 500)}\n\nWhy it failed:\n${rescue.lastFailure.slice(0, 500)}`,
        ['Retry Segment with Guidance', 'Skip Segment & Continue', 'Stop Harness']
      );
      if (esc.action === 'stop' || deps.signal.aborted) return false;
      if (esc.action === 'skip') {
        deps.post({ type: 'info', message: `Skipped segment "${seg.title}" by user decision.` });
        break;
      }
      humanGuidance = esc.guidance || 'Use simpler minimal implementation for this segment.';
    }

    void appendWorkLog({ phase: 'HARNESS', action: `Segment ${i + 1}/${segments.length}: ${seg.title}`, detail: `Dev: #${seg.personaId} · Tester: #${seg.testerId}` });
    await deps.saveCp({ completedSegments: i + 1, completedDevTickets: i + 1 });
  }
  return true;
}
