import { logInfo, logWarn } from '../../../core/logging/logger';
import { withSpan } from '../../../core/logging/tracer';
import { getEffectiveMaxFileLines } from '../../../core/permissions/fileLimitGuard';
import { LMStudioClient } from '../../../infra/llm/client';
import { FileSnapshot } from '../../../tools/tools';
import { executeAutoStep, runAutoFixStep } from './autoStepExecutor';
import { buildAutoPlanPrompt, buildLedgerSteps, parseJsonBlock, RawPlanJson, readFilesMap } from './autoSteps';
import { getMaxAutoFixAttempts, runAutoVerifyCommand } from './autoVerify';
import { AutoTaskLedger, clearAutoLedger, reconcileLedgerWithDisk, writeAutoLedger } from './taskLedger';
import { buildWorkspaceIndex } from './workspaceIndex';

export interface AutoMachineHost {
  client: LMStudioClient;
  modelId: string;
  root: string;
  signal: AbortSignal;
  post: (msg: unknown) => void;
  recordSnapshots: (snapshots: FileSnapshot[]) => Promise<void>;
}

export async function runAutoStateMachine(
  host: AutoMachineHost,
  goal: string,
  resumeLedger?: AutoTaskLedger | null
): Promise<{ handled: boolean; touchedFiles: string[]; summary: string }> {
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

  const maxFixAttempts = getMaxAutoFixAttempts();
  if (resumeLedger) {
    ledger = reconcileLedgerWithDisk({ ...resumeLedger, workspaceFiles: idx.workspaceFiles, fixAttempts: 0 }, root);
    readMap = { ...readMap, ...readFilesMap(root, ledger.filesToRead, validFiles) };
    postInfo(`Resuming task from **${ledger.phase}** (${ledger.steps.filter((s) => s.status === 'done').length}/${ledger.steps.length} steps complete).`);
  } else {
    setStatus('Planning concrete file steps...', 'PLAN');
    const planPrompt = buildAutoPlanPrompt(goal, idx, readMap);
    const rawPlan = await withSpan('auto.plan', { model: modelId }, () => client.completeOnce(modelId, [{ role: 'system', content: `You are a precise software architect. Plan ONE small feature at a time (ignore unrelated features) with modular files under ${maxLines} lines. Output ONLY valid JSON matching the requested schema.` }, { role: 'user', content: planPrompt }], signal, 0.1));
    const parsed = parseJsonBlock<RawPlanJson>(rawPlan);
    if (!parsed?.steps || parsed.steps.length === 0) { logWarn('AutoSM', 'PLAN returned no valid steps, falling back to agent loop'); return { handled: false, touchedFiles: [], summary: '' }; }
    const filesToRead = (parsed.files_to_read || []).filter((f) => validFiles.has(f));
    readMap = { ...readMap, ...readFilesMap(root, filesToRead, validFiles) };
    const steps = buildLedgerSteps(parsed.steps);
    ledger = { taskId: `auto_${Date.now()}`, goal, phase: 'EXECUTE', workspaceFiles: idx.workspaceFiles, testCommand: parsed.test_command ?? idx.testCommand, filesToRead, steps, completedFiles: [], fixAttempts: 0, updatedAt: new Date().toISOString() };
    await writeAutoLedger(ledger);
    postInfo(`**Plan (${steps.length} step${steps.length === 1 ? '' : 's'}):**\n${steps.map((s, i) => `${i + 1}. ${s.title}${s.targetPath ? ` (\`${s.targetPath}\`)` : ''}`).join('\n')}`);
  }

  const snapshots: FileSnapshot[] = [], touched = new Set<string>(ledger.completedFiles);
  for (let i = 0; i < ledger.steps.length && !signal.aborted; i++) {
    const step = ledger.steps[i];
    if (step.status === 'done') continue;
    ledger.phase = 'EXECUTE';
    logInfo('AutoSM', `EXECUTE [${i + 1}/${ledger.steps.length}] ${step.action} ${step.targetPath}`);
    setStatus(`[${i + 1}/${ledger.steps.length}] ${step.title}`, 'EXECUTE');
    await executeAutoStep({ client, modelId, root, signal, maxLines, ledger, step, stepIdx: i, readMap, snapshots, touched, recordSnapshots: host.recordSnapshots });
  }

  while (!signal.aborted && ledger.testCommand) {
    ledger.phase = 'VERIFY';
    logInfo('AutoSM', `VERIFY cmd=${ledger.testCommand}`);
    setStatus(`Verifying: ${ledger.testCommand}`, 'VERIFY');
    const vr = await withSpan('auto.verify', { cmd: ledger.testCommand }, () => runAutoVerifyCommand(ledger.testCommand!, root));
    ledger.testCommand = vr.effectiveCmd;
    ledger.lastVerifyOutput = vr.output.slice(0, 2000);
    if (!/^Tool error:/i.test(vr.output)) {
      ledger.phase = 'DONE'; await clearAutoLedger(); if (snapshots.length > 0) await host.recordSnapshots(snapshots);
      const summary = `Completed ${ledger.steps.length} step(s) and verified with \`${ledger.testCommand}\`.`;
      postInfo(`✓ ${summary}\n${vr.output.slice(0, 500)}`);
      return { handled: true, touchedFiles: Array.from(touched), summary };
    }
    if (vr.missingRunner) {
      ledger.phase = 'DONE'; await clearAutoLedger(); if (snapshots.length > 0) await host.recordSnapshots(snapshots);
      const noTests = /exit 5|no tests ran\b/i.test(vr.output);
      const msg = noTests ? `ℹ️ No tests collected for \`${ledger.testCommand}\`. Changes were applied, verification skipped.` : `⚠️ Test runner not found (\`${ledger.testCommand}\`). Changes were applied, verification skipped.`;
      postInfo(msg);
      return { handled: true, touchedFiles: Array.from(touched), summary: msg };
    }
    if (ledger.fixAttempts >= maxFixAttempts) {
      ledger.phase = 'BLOCKED'; await writeAutoLedger(ledger); if (snapshots.length > 0) await host.recordSnapshots(snapshots);
      const filesList = Array.from(touched).join(', ') || 'none recorded';
      const msg = `⚠️ Verification failed after **${ledger.fixAttempts}** fix attempts.\n- **Command:** \`${ledger.testCommand}\`\n- **Touched files:** ${filesList}\n- **Error output:** ${vr.output.slice(-600)}\n- **How to help:** Reply with specific guidance (or expected behavior/test path), or click **▶ Continue (/continue)** for ${maxFixAttempts} more attempts.`;
      host.post({ type: 'error', message: msg });
      return { handled: true, touchedFiles: Array.from(touched), summary: msg };
    }
    ledger.phase = 'FIX'; ledger.fixAttempts++; setStatus(`Fixing test failure (${ledger.fixAttempts}/${maxFixAttempts})...`, 'FIX');
    if (!(await runAutoFixStep({ client, modelId, signal, maxLines, ledger, readMap, snapshots, touched, recordSnapshots: host.recordSnapshots }))) break;
  }
  ledger.phase = 'DONE'; await clearAutoLedger(); if (snapshots.length > 0) await host.recordSnapshots(snapshots);
  const doneSummary = `Completed ${ledger.steps.filter((s) => s.status === 'done').length}/${ledger.steps.length} step(s).`;
  postInfo(`✓ ${doneSummary}`);
  return { handled: true, touchedFiles: Array.from(touched), summary: doneSummary };
}
