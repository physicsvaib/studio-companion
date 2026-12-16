import * as fs from 'fs';
import * as path from 'path';
import { getRuntimeHost } from '../../../core/host/runtimeHost';

export type ProbePhase = 'PREDICT' | 'CHANGE' | 'VERIFY' | 'ADAPT' | 'DONE';

export interface ProbeEntry {
  iteration: number;
  problem: string;
  prediction: string;
  indicator: string;
  actionSummary: string;
  outcome: 'kept' | 'adjusted' | 'reverted';
  evidence: string;
}

export interface ProbeLedger {
  goal: string;
  phase: ProbePhase;
  iteration: number;
  maxIterations: number;
  entries: ProbeEntry[];
  updatedAt: number;
}

function getProbeLedgerPath(): string | null {
  const root = getRuntimeHost().getWorkspaceRoot();
  return root ? path.join(root, '.studio_companion', 'scratch_pad', 'probe_ledger.json') : null;
}

export async function readProbeLedger(): Promise<ProbeLedger | null> {
  const p = getProbeLedgerPath();
  if (!p || !fs.existsSync(p)) return null;
  try {
    return JSON.parse(await fs.promises.readFile(p, 'utf8')) as ProbeLedger;
  } catch {
    return null;
  }
}

export async function writeProbeLedger(ledger: ProbeLedger): Promise<void> {
  const p = getProbeLedgerPath();
  if (!p) return;
  ledger.updatedAt = Date.now();
  await fs.promises.mkdir(path.dirname(p), { recursive: true });
  await fs.promises.writeFile(p, JSON.stringify(ledger, null, 2), 'utf8');
}

export async function clearProbeLedger(): Promise<void> {
  const p = getProbeLedgerPath();
  if (!p || !fs.existsSync(p)) return;
  try { await fs.promises.unlink(p); } catch { /* ignore */ }
}

export function formatProbeHistory(entries: ProbeEntry[]): string {
  if (!entries.length) return 'No prior probes yet.';
  return entries
    .slice(-4)
    .map((e) => `#${e.iteration} [${e.outcome.toUpperCase()}] Problem: ${e.problem} | Prediction: ${e.prediction} | Evidence: ${e.evidence.slice(0, 180)}`)
    .join('\n');
}
