import { getRuntimeHost } from '../../../core/host/runtimeHost';
import * as fs from 'fs';
import * as path from 'path';

export type AutoPhase = 'INDEX' | 'PLAN' | 'EXECUTE' | 'VERIFY' | 'FIX' | 'DONE' | 'BLOCKED';

export interface LedgerStep {
  id: string;
  title: string;
  action: 'create' | 'edit' | 'command';
  targetPath: string;
  description: string;
  status: 'pending' | 'done' | 'failed';
  notes?: string;
}

export interface AutoTaskLedger {
  taskId: string;
  goal: string;
  phase: AutoPhase;
  workspaceFiles: string[];
  testCommand: string | null;
  filesToRead: string[];
  steps: LedgerStep[];
  completedFiles: string[];
  lastVerifyOutput?: string;
  fixAttempts: number;
  updatedAt: string;
}

function getLedgerPath(): string | null {
  const root = getRuntimeHost().getWorkspaceRoot();
  return root ? path.join(root, '.studio_companion', 'scratch_pad', 'auto_ledger.json') : null;
}

export async function readAutoLedger(): Promise<AutoTaskLedger | null> {
  const p = getLedgerPath();
  if (!p || !fs.existsSync(p)) return null;
  try {
    const raw = await fs.promises.readFile(p, 'utf8');
    const parsed = JSON.parse(raw) as AutoTaskLedger;
    return parsed && Array.isArray(parsed.steps) ? parsed : null;
  } catch {
    return null;
  }
}

export async function writeAutoLedger(ledger: AutoTaskLedger): Promise<void> {
  const p = getLedgerPath();
  if (!p) return;
  ledger.updatedAt = new Date().toISOString();
  await fs.promises.mkdir(path.dirname(p), { recursive: true });
  await fs.promises.writeFile(p, JSON.stringify(ledger, null, 2), 'utf8');
}

export async function clearAutoLedger(): Promise<void> {
  const p = getLedgerPath();
  if (!p || !fs.existsSync(p)) return;
  await fs.promises.unlink(p).catch(() => undefined);
}

export function reconcileLedgerWithDisk(ledger: AutoTaskLedger, root: string): AutoTaskLedger {
  const completed = new Set(ledger.completedFiles);
  for (const step of ledger.steps) {
    if (step.action === 'create' && step.targetPath) {
      const full = path.join(root, step.targetPath);
      if (fs.existsSync(full) && fs.statSync(full).size > 0) {
        step.status = 'done';
        completed.add(step.targetPath);
      }
    }
  }
  ledger.completedFiles = Array.from(completed);
  return ledger;
}

export function formatLedgerAwareness(ledger: AutoTaskLedger, currentStepId?: string): string {
  const done = ledger.steps.filter((s) => s.status === 'done');
  const pending = ledger.steps.filter((s) => s.status !== 'done');
  const lines = [
    `=== TASK STATE (${ledger.phase}) ===`,
    `Goal: ${ledger.goal}`,
    `Completed (${done.length}/${ledger.steps.length}): ${done.length ? done.map((s) => s.title).join(' | ') : 'none yet'}`,
    `Files on disk from this task: ${ledger.completedFiles.length ? ledger.completedFiles.join(', ') : 'none yet'}`,
    `Remaining (${pending.length}): ${pending.map((s) => (s.id === currentStepId ? `[NOW] ${s.title}` : s.title)).join(' | ') || 'none'}`,
  ];
  if (ledger.testCommand) lines.push(`Test Command: ${ledger.testCommand}`);
  if (ledger.lastVerifyOutput) lines.push(`Last Verify Output:\n${ledger.lastVerifyOutput.slice(0, 1200)}`);
  return lines.join('\n');
}
