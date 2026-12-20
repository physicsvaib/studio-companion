import * as fs from 'fs';
import * as path from 'path';
import { withSpan } from '../../../core/logging/tracer';
import { LMStudioClient } from '../../../infra/llm/client';
import { runAutoCommandStep } from './autoCommandStep';
import { captureSnapshot, executeTool, FileSnapshot } from '../../../tools/tools';
import { parseJsonBlock, stripThinkAndFences } from './autoSteps';
import { AutoTaskLedger, formatLedgerAwareness, LedgerStep, writeAutoLedger } from './taskLedger';

export async function executeAutoStep(opts: {
  client: LMStudioClient; modelId: string; root: string; signal: AbortSignal; maxLines: number;
  ledger: AutoTaskLedger; step: LedgerStep; stepIdx: number;
  readMap: Record<string, string>; snapshots: FileSnapshot[]; touched: Set<string>;
  recordSnapshots: (snaps: FileSnapshot[]) => Promise<void>;
}): Promise<void> {
  const { step, stepIdx, root, ledger, readMap, snapshots, touched } = opts;
  if (step.action === 'command') {
    await runAutoCommandStep({ client: opts.client, modelId: opts.modelId, root, signal: opts.signal, ledger, step, stepIdx });
    return;
  }
  const existingTarget = step.targetPath && fs.existsSync(path.join(root, step.targetPath))
    ? fs.readFileSync(path.join(root, step.targetPath), 'utf8').slice(0, 4500) : '';
  const ctxFiles = Object.entries(readMap).map(([k, v]) => `--- ${k} ---\n${v}`).join('\n\n');
  const codePrompt = [
    formatLedgerAwareness(ledger, step.id),
    `Current Step: ${step.title} (${step.action} ${step.targetPath})`,
    `Details: ${step.description}`,
    ctxFiles ? `Reference Files:\n${ctxFiles}` : '',
    existingTarget ? `Current Content of ${step.targetPath}:\n${existingTarget}` : '',
    `Output ONLY the complete final file content for "${step.targetPath}" with no prose or explanation.`,
  ].filter(Boolean).join('\n\n');

  const rawCode = await withSpan('auto.execute', { step: stepIdx + 1, action: step.action, target: step.targetPath }, () =>
    opts.client.completeOnce(opts.modelId, [
      { role: 'system', content: `You are an expert software engineer. Keep the file under ${opts.maxLines} lines with clear naming and ZERO comments or docstrings (no //, #, /* */, triple-quoted docstrings, or JSDoc). Output ONLY the complete file source code.` },
      { role: 'user', content: codePrompt },
    ], opts.signal, 0.1)
  );
  const code = stripThinkAndFences(rawCode);
  if (!code || !step.targetPath) { step.status = 'failed'; await writeAutoLedger(ledger); return; }
  const snap = await captureSnapshot('create_file', { path: step.targetPath });
  const res = await executeTool('create_file', { path: step.targetPath, content: code, overwrite: true });
  if (res.diff && !/^(Tool error:|Blocked:|Error:)/i.test(res.output.trim())) {
    step.status = 'done';
    if (snap) { snapshots.push(snap); await opts.recordSnapshots([snap]); }
    touched.add(step.targetPath);
    ledger.completedFiles = Array.from(touched);
    readMap[step.targetPath] = code.slice(0, 3500);
  } else {
    step.status = 'failed';
    step.notes = res.output;
  }
  await writeAutoLedger(ledger);
}

export async function runAutoFixStep(opts: {
  client: LMStudioClient; modelId: string; signal: AbortSignal; maxLines: number;
  ledger: AutoTaskLedger; readMap: Record<string, string>; snapshots: FileSnapshot[]; touched: Set<string>;
  recordSnapshots: (snaps: FileSnapshot[]) => Promise<void>;
}): Promise<boolean> {
  const { ledger, readMap, snapshots, touched } = opts;
  const filesBlock = Object.entries(readMap).map(([k, v]) => `--- ${k} ---\n${v}`).join('\n\n');
  const fixRaw = await withSpan('auto.fix', { attempt: ledger.fixAttempts }, () =>
    opts.client.completeOnce(opts.modelId, [
      { role: 'system', content: `Fix the failing tests while keeping the file under ${opts.maxLines} lines. Return ONLY JSON: {"targetPath":"...","content":"full updated file content"}.` },
      { role: 'user', content: `${formatLedgerAwareness(ledger)}\n\nFiles:\n${filesBlock}` },
    ], opts.signal, 0.1)
  );
  const fix = parseJsonBlock<{ targetPath?: string; content?: string }>(fixRaw);
  if (!fix?.targetPath || !fix?.content) {
    ledger.phase = 'BLOCKED';
    await writeAutoLedger(ledger);
    return false;
  }
  const snap = await captureSnapshot('create_file', { path: fix.targetPath });
  const content = stripThinkAndFences(fix.content);
  const res = await executeTool('create_file', { path: fix.targetPath, content, overwrite: true });
  if (!res.diff || /^(Tool error:|Blocked:|Error:)/i.test(res.output.trim())) {
    await writeAutoLedger(ledger);
    return false;
  }
  if (snap) { snapshots.push(snap); await opts.recordSnapshots([snap]); }
  touched.add(fix.targetPath);
  readMap[fix.targetPath] = content.slice(0, 3500);
  await writeAutoLedger(ledger);
  return true;
}
