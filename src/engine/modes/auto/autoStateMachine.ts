import * as fs from 'fs';
import * as path from 'path';
import { LMStudioClient } from '../../../infra/llm/client';
import { captureSnapshot, executeTool, FileSnapshot } from '../../../tools/tools';
import { runStreamingTerminal } from '../../../tools/terminalExec';
import { runAutoVerifyCommand } from './autoVerify';
import { buildWorkspaceIndex } from './workspaceIndex';
import { AutoTaskLedger, clearAutoLedger, formatLedgerAwareness, LedgerStep, reconcileLedgerWithDisk, writeAutoLedger } from './taskLedger';
import { logInfo, logWarn } from '../../../core/logging/logger';
import { withSpan } from '../../../core/logging/tracer';
import { getEffectiveMaxFileLines } from '../../../core/permissions/fileLimitGuard';
export interface AutoMachineHost { client: LMStudioClient; modelId: string; root: string; signal: AbortSignal; post: (msg: unknown) => void; recordSnapshots: (snapshots: FileSnapshot[]) => Promise<void>; }
interface RawPlanJson {
  files_to_read?: string[];
  test_command?: string | null;
  steps?: Array<{ title?: string; action?: 'create' | 'edit' | 'command'; targetPath?: string; description?: string }>;
}
function stripThinkAndFences(raw: string): string {
  const noThink = raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  const fenced = noThink.match(/^```[a-zA-Z0-9_-]*\n([\s\S]*?)\n```$/);
  return (fenced ? fenced[1] : noThink).trim();
}
function parseJsonBlock<T>(raw: string): T | null {
  const cleaned = raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  const match = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/)?.[1] || cleaned.match(/\{[\s\S]*\}/)?.[0] || cleaned;
  try { return JSON.parse(match) as T; } catch { return null; }
}
function readFilesMap(root: string, relPaths: string[], validSet: Set<string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const rel of relPaths.slice(0, 6)) {
    if (!validSet.has(rel)) continue;
    try {
      const full = path.join(root, rel);
      if (fs.existsSync(full) && !fs.statSync(full).isDirectory()) out[rel] = fs.readFileSync(full, 'utf8').slice(0, 3500);
    } catch { /* ignore */ }
  }
  return out;
}
export async function runAutoStateMachine(host: AutoMachineHost, goal: string, resumeLedger?: AutoTaskLedger | null): Promise<{ handled: boolean; touchedFiles: string[]; summary: string }> {
  const { client, modelId, root, signal } = host;
  const setStatus = (status: string, phase: string) => host.post({ type: 'agentStatus', status, phase });
  const postInfo = (message: string) => host.post({ type: 'info', message });
  const maxLines = getEffectiveMaxFileLines();
  setStatus('Indexing workspace & environment...', 'INDEX');
  const idx = await withSpan('auto.index', { root }, () => buildWorkspaceIndex(root, goal));
  logInfo('AutoSM', `INDEX files=${idx.workspaceFiles.length} testCmd=${idx.testCommand || 'none'}`);
  const validFiles = new Set(idx.workspaceFiles);
  let ledger: AutoTaskLedger;
  let readMap: Record<string, string> = { ...idx.preloadedFiles };
  if (resumeLedger) {
    ledger = reconcileLedgerWithDisk({ ...resumeLedger, workspaceFiles: idx.workspaceFiles }, root);
    readMap = { ...readMap, ...readFilesMap(root, ledger.filesToRead, validFiles) };
    postInfo(`Resuming task from **${ledger.phase}** (${ledger.steps.filter((s) => s.status === 'done').length}/${ledger.steps.length} steps complete).`);
  } else {
    setStatus('Planning concrete file steps...', 'PLAN');
    const planPrompt = [
      `Goal: ${goal}`,
      `Manifest & Env:\n${idx.manifestSummary}`,
      `Detected Test Command: ${idx.testCommand || 'none'}`,
      `Workspace Files (ONLY reference existing paths from this list when reading/editing):\n${idx.workspaceFiles.slice(0, 140).join('\n')}`,
      Object.keys(readMap).length ? `Preloaded Files:\n${Object.entries(readMap).map(([k, v]) => `--- ${k} ---\n${v}`).join('\n\n')}` : '',
      'Return ONLY valid JSON: {"files_to_read":["..."],"test_command":"...or null","steps":[{"title":"...","action":"create|edit|command","targetPath":"...","description":"..."}]} (max 4 steps, strictly ONE single feature only).',
    ].filter(Boolean).join('\n\n');
    const rawPlan = await withSpan('auto.plan', { model: modelId }, () => client.completeOnce(modelId, [{ role: 'system', content: `You are a precise software architect. Plan ONE small feature at a time (ignore unrelated features) with modular files under ${maxLines} lines. Output ONLY valid JSON matching the requested schema.` }, { role: 'user', content: planPrompt }], signal, 0.1));
    const parsed = parseJsonBlock<RawPlanJson>(rawPlan);
    if (!parsed?.steps || parsed.steps.length === 0) { logWarn('AutoSM', 'PLAN returned no valid steps, falling back to agent loop'); return { handled: false, touchedFiles: [], summary: '' }; }
    const filesToRead = (parsed.files_to_read || []).filter((f) => validFiles.has(f));
    readMap = { ...readMap, ...readFilesMap(root, filesToRead, validFiles) };
    const steps: LedgerStep[] = parsed.steps.slice(0, 4).map((s, i) => ({
      id: `step_${i + 1}`,
      title: String(s.title || `Step ${i + 1}`),
      action: s.action === 'edit' || s.action === 'command' ? s.action : 'create',
      targetPath: String(s.targetPath || ''),
      description: String(s.description || s.title || ''),
      status: 'pending',
    }));
    ledger = {
      taskId: `auto_${Date.now()}`, goal, phase: 'EXECUTE', workspaceFiles: idx.workspaceFiles,
      testCommand: parsed.test_command ?? idx.testCommand, filesToRead, steps,
      completedFiles: [], fixAttempts: 0, updatedAt: new Date().toISOString(),
    };
    await writeAutoLedger(ledger);
    postInfo(`**Plan (${steps.length} step${steps.length === 1 ? '' : 's'}):**\n${steps.map((s, i) => `${i + 1}. ${s.title}${s.targetPath ? ` (\`${s.targetPath}\`)` : ''}`).join('\n')}`);
  }
  const snapshots: FileSnapshot[] = [];
  const touched = new Set<string>(ledger.completedFiles);
  for (let i = 0; i < ledger.steps.length; i++) {
    if (signal.aborted) break;
    const step = ledger.steps[i];
    if (step.status === 'done') continue;
    ledger.phase = 'EXECUTE';
    logInfo('AutoSM', `EXECUTE [${i + 1}/${ledger.steps.length}] ${step.action} ${step.targetPath}`);
    setStatus(`[${i + 1}/${ledger.steps.length}] ${step.title}`, 'EXECUTE');
    if (step.action === 'command') {
      const out = await runStreamingTerminal(`auto_cmd_${i}`, step.targetPath || step.description, root, undefined, 45000);
      step.status = /^Tool error:/i.test(out) ? 'failed' : 'done';
      step.notes = out.slice(0, 500);
      await writeAutoLedger(ledger);
      continue;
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
    const rawCode = await withSpan('auto.execute', { step: i + 1, action: step.action, target: step.targetPath }, () => client.completeOnce(modelId, [{ role: 'system', content: `You are an expert software engineer. Keep the file under ${maxLines} lines with clear naming and ZERO comments or docstrings (no //, #, /* */, triple-quoted docstrings, or JSDoc). Output ONLY the complete file source code.` }, { role: 'user', content: codePrompt }], signal, 0.1));
    const code = stripThinkAndFences(rawCode);
    if (code && step.targetPath) {
      const snap = await captureSnapshot('create_file', { path: step.targetPath });
      if (snap) snapshots.push(snap);
      const res = await executeTool('create_file', { path: step.targetPath, content: code, overwrite: true });
      if (!/^(Tool error:|Blocked:)/i.test(res.output)) {
        step.status = 'done';
        if (snap) await host.recordSnapshots([snap]);
        touched.add(step.targetPath);
        ledger.completedFiles = Array.from(touched);
        readMap[step.targetPath] = code.slice(0, 3500);
      } else { step.status = 'failed'; step.notes = res.output; }
    } else { step.status = 'failed'; }
    await writeAutoLedger(ledger);
  }
  while (!signal.aborted && ledger.testCommand) {
    ledger.phase = 'VERIFY';
    logInfo('AutoSM', `VERIFY cmd=${ledger.testCommand}`);
    setStatus(`Verifying: ${ledger.testCommand}`, 'VERIFY');
    const vr = await withSpan('auto.verify', { cmd: ledger.testCommand }, () => runAutoVerifyCommand(ledger.testCommand!, root));
    ledger.testCommand = vr.effectiveCmd;
    const vOut = vr.output;
    ledger.lastVerifyOutput = vOut.slice(0, 2000);
    if (!/^Tool error:/i.test(vOut)) {
      ledger.phase = 'DONE';
      await clearAutoLedger();
      if (snapshots.length > 0) await host.recordSnapshots(snapshots);
      const summary = `Completed ${ledger.steps.length} step(s) and verified with \`${ledger.testCommand}\`.`;
      postInfo(`✓ ${summary}\n${vOut.slice(0, 500)}`);
      return { handled: true, touchedFiles: Array.from(touched), summary };
    }
    if (vr.missingRunner) {
      ledger.phase = 'DONE';
      await clearAutoLedger();
      if (snapshots.length > 0) await host.recordSnapshots(snapshots);
      const msg = `⚠️ Test runner not found (\`${ledger.testCommand}\`). Files were created, but verification was skipped:\n${vOut.slice(0, 500)}`;
      host.post({ type: 'error', message: msg });
      return { handled: true, touchedFiles: Array.from(touched), summary: msg };
    }
    if (ledger.fixAttempts >= 2) {
      ledger.phase = 'BLOCKED';
      await writeAutoLedger(ledger);
      if (snapshots.length > 0) await host.recordSnapshots(snapshots);
      const msg = `⚠️ Tests failed after ${ledger.fixAttempts} fix attempt(s). Say **/continue** to resume fixing:\n${vOut.slice(0, 800)}`;
      host.post({ type: 'error', message: msg });
      return { handled: true, touchedFiles: Array.from(touched), summary: msg };
    }
    ledger.phase = 'FIX';
    ledger.fixAttempts++;
    setStatus(`Fixing test failure (${ledger.fixAttempts}/2)...`, 'FIX');
    const fixRaw = await withSpan('auto.fix', { attempt: ledger.fixAttempts }, () => client.completeOnce(modelId, [{ role: 'system', content: `Fix the failing tests while keeping the file under ${maxLines} lines. Return ONLY JSON: {"targetPath":"...","content":"full updated file content"}.` }, { role: 'user', content: `${formatLedgerAwareness(ledger)}\n\nFiles:\n${Object.entries(readMap).map(([k, v]) => `--- ${k} ---\n${v}`).join('\n\n')}` }], signal, 0.1));
    const fix = parseJsonBlock<{ targetPath?: string; content?: string }>(fixRaw);
    if (!fix?.targetPath || !fix?.content) { ledger.phase = 'BLOCKED'; await writeAutoLedger(ledger); break; }
    const snap = await captureSnapshot('create_file', { path: fix.targetPath });
    if (snap) snapshots.push(snap);
    await executeTool('create_file', { path: fix.targetPath, content: stripThinkAndFences(fix.content), overwrite: true });
    if (snap) await host.recordSnapshots([snap]);
    touched.add(fix.targetPath);
    readMap[fix.targetPath] = stripThinkAndFences(fix.content).slice(0, 3500);
    await writeAutoLedger(ledger);
  }
  ledger.phase = 'DONE';
  await clearAutoLedger();
  if (snapshots.length > 0) await host.recordSnapshots(snapshots);
  const doneSummary = `Completed ${ledger.steps.filter((s) => s.status === 'done').length}/${ledger.steps.length} step(s).`;
  postInfo(`✓ ${doneSummary}`);
  return { handled: true, touchedFiles: Array.from(touched), summary: doneSummary };
}
