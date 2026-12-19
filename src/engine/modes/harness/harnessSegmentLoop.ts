import { FileSnapshot, revertSnapshots } from '../../../tools/tools';
import { appendWorkLog } from '../../../infra/storage/scratchpad';
import { didTesterReportFailure, readHarnessFile } from './harnessPad';
import { buildSegmentRescuePrompt, buildTesterPrompt } from './harnessPrompts';
import { HarnessSegment } from './harnessSegments';
import { SegmentLoopDeps, runSegmentDevVerifyIter } from './harnessSegmentDeps';

export type { SegmentLoopDeps } from './harnessSegmentDeps';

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
    const feedback = [extraGuidance, lastFailure].filter(Boolean).join('\n\n');
    const testOut = await runSegmentDevVerifyIter(deps, seg, idx, total, iter, prdText, qaPlanText, archText, contractsText, feedback, trackSnaps);
    if (testOut === null || deps.signal.aborted) return { passed: false, lastFailure: 'Aborted', snapshots: segSnapshots };
    if (testOut.trim() && !didTesterReportFailure(testOut)) return { passed: true, lastFailure: '', snapshots: segSnapshots };
    lastFailure = testOut.trim() ? testOut.slice(0, 1200) : 'Tester returned empty verification output.';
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
        ['Search Online & Retry', 'Retry Segment with Guidance', 'Skip Segment & Continue', 'Stop Harness']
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
