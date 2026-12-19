import { FileSnapshot } from '../../../tools/tools';
import { HarnessCheckpoint, appendHarnessReceipt } from './harnessPad';
import { buildDevTicketPrompt, buildTesterPrompt } from './harnessPrompts';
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

export async function runSegmentDevVerifyIter(
  deps: SegmentLoopDeps,
  seg: HarnessSegment,
  idx: number,
  total: number,
  iter: number,
  prdText: string,
  qaPlanText: string,
  archText: string,
  contractsText: string,
  feedback: string,
  trackSnaps: (snaps: FileSnapshot[]) => void
): Promise<string | null> {
  deps.emitStage(4, `Dev (#${seg.personaId}) · Segment ${idx + 1}/${total}`, `${iter > 1 ? 'Iterating on' : 'Implementing'}: ${seg.title}`, iter);
  const devOut = await deps.runStage(
    seg.personaId,
    buildDevTicketPrompt({ personaId: seg.personaId, title: seg.title, targetFiles: seg.targetFiles }, prdText, archText, contractsText, feedback || undefined),
    `Dev ${idx + 1}/${total} · #${seg.personaId}`,
    trackSnaps
  );
  await appendHarnessReceipt('04_dev_receipts.md', `## ${seg.id} (${seg.personaId}, iter ${iter}): ${seg.title}\n${devOut.slice(0, 450)}`);
  if (deps.signal.aborted) return null;

  deps.emitStage(5, `QA (#${seg.testerId}) · Segment ${idx + 1}/${total}`, `Verifying segment (iter ${iter}/2)...`, iter);
  const testOut = await deps.runStage(
    seg.testerId,
    buildTesterPrompt(seg.testerId, prdText, qaPlanText, contractsText, seg, true),
    `Verify ${idx + 1}/${total} · #${seg.testerId}`,
    trackSnaps
  );
  await appendHarnessReceipt('05_qa_report.md', `## ${seg.id} (${seg.testerId}, iter ${iter})\n${testOut.slice(0, 500)}`);
  return testOut;
}
