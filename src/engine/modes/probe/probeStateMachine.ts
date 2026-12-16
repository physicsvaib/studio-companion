import * as fs from 'fs';
import * as path from 'path';
import { LMStudioClient } from '../../../infra/llm/client';
import { captureSnapshot, executeTool, FileSnapshot, revertSnapshots } from '../../../tools/tools';
import { runStreamingTerminal } from '../../../tools/terminalExec';
import { appendProblemFaced, appendWorkLog } from '../../../infra/storage/scratchpad';
import { buildWorkspaceIndex } from '../auto/workspaceIndex';
import { withSpan } from '../../../core/logging/tracer';
import { getEffectiveMaxFileLines } from '../../../core/permissions/fileLimitGuard';
import { clearProbeLedger, formatProbeHistory, ProbeLedger, writeProbeLedger } from './probeLedger';

export interface ProbeMachineHost {
  client: LMStudioClient; modelId: string; root: string; signal: AbortSignal;
  post: (msg: unknown) => void; recordSnapshots: (snapshots: FileSnapshot[]) => Promise<void>;
}

interface RawProbePlan {
  done?: boolean; summary?: string; problem?: string; prediction?: string; indicator?: string;
  indicatorCommand?: string | null; action?: 'edit' | 'create' | 'command';
  targetPath?: string; oldText?: string; newText?: string; content?: string; command?: string;
}

interface RawAdaptDecision {
  decision?: 'keep' | 'adjust' | 'revert';
  reason?: string;
  done?: boolean;
}

function parseJsonBlock<T>(raw: string): T | null {
  const cleaned = raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  const match = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/)?.[1] || cleaned.match(/\{[\s\S]*\}/)?.[0] || cleaned;
  try { return JSON.parse(match) as T; } catch { return null; }
}

function readCandidateSnippets(root: string, files?: string[]): string {
  if (!files?.length) return '';
  return files.slice(0, 5).map((rel) => {
    try {
      const full = path.join(root, rel);
      if (!fs.existsSync(full) || fs.statSync(full).isDirectory()) return '';
      return `--- ${rel} ---\n${fs.readFileSync(full, 'utf8').slice(0, 2200)}`;
    } catch { return ''; }
  }).filter(Boolean).join('\n\n');
}

export async function runProbeStateMachine(
  host: ProbeMachineHost,
  goal: string,
  resumeLedger?: ProbeLedger | null
): Promise<{ handled: boolean; touchedFiles: string[]; summary: string }> {
  const { client, modelId, root, signal } = host;
  const setStatus = (status: string, phase: string) => host.post({ type: 'agentStatus', status, phase });
  const postInfo = (message: string) => host.post({ type: 'info', message });
  const maxLines = getEffectiveMaxFileLines();

  const idx = await withSpan('probe.index', { root }, () => buildWorkspaceIndex(root, goal));
  const ledger: ProbeLedger = resumeLedger ?? {
    goal, phase: 'PREDICT', iteration: 0, maxIterations: 5, entries: [], updatedAt: Date.now(),
  };
  const touched = new Set<string>();
  const candidateList = Object.keys(idx.preloadedFiles).length ? Object.keys(idx.preloadedFiles) : idx.workspaceFiles;
  const snippets = readCandidateSnippets(root, candidateList);

  while (ledger.iteration < ledger.maxIterations) {
    if (signal.aborted) break;
    ledger.iteration++;
    ledger.phase = 'PREDICT';
    await writeProbeLedger(ledger);
    setStatus(`Probe #${ledger.iteration}: predicting small change & indicator...`, 'PREDICT');

    const predictRaw = await withSpan('probe.predict', { iteration: ledger.iteration }, () => client.completeOnce(modelId, [
      { role: 'system', content: `You are in PROBE mode (Predict -> Change -> Verify -> Adapt). Focus strictly on ONE single feature or bug at a time—propose ONE small, reversible change, state what you predict will happen, and pick an observable indicator (test/build command or diagnostics). Reply ONLY with JSON: {"done":false,"problem":"...","prediction":"...","indicator":"...","indicatorCommand":"npm test|null","action":"edit|create|command","targetPath":"rel/path","oldText":"...","newText":"...","content":"...","command":"..."}. Set done:true if the goal is already satisfied. Keep every code file under ${maxLines} lines (split larger modules). Use clear naming and separation of concerns with ZERO comments or docstrings (no //, #, /* */, triple-quoted docstrings, or JSDoc).` },
      { role: 'user', content: `Goal: ${goal}\nTest runner: ${idx.testCommand}\nPrior probes:\n${formatProbeHistory(ledger.entries)}\n\nFiles:\n${idx.workspaceFiles.slice(0, 80).join(', ')}\n\nSnippets:\n${snippets}` },
    ], signal, 0.1));

    const plan = parseJsonBlock<RawProbePlan>(predictRaw);
    if (!plan) return { handled: ledger.entries.length > 0, touchedFiles: [...touched], summary: 'Probe could not parse a valid prediction.' };
    if (plan.done) {
      ledger.phase = 'DONE';
      await clearProbeLedger();
      return { handled: true, touchedFiles: [...touched], summary: plan.summary || 'Probe goal verified and complete.' };
    }

    const problem = (plan.problem || 'Target improvement').trim();
    const prediction = (plan.prediction || 'Change improves target behavior without regressions').trim();
    const indicator = (plan.indicator || idx.testCommand || 'diagnostics').trim();
    postInfo(`**Probe #${ledger.iteration} — PREDICT**\n- **Problem:** ${problem}\n- **Prediction:** ${prediction}\n- **Indicator:** ${indicator}`);

    ledger.phase = 'CHANGE';
    await writeProbeLedger(ledger);
    setStatus(`Probe #${ledger.iteration}: applying 1 small change...`, 'CHANGE');

    let snap: FileSnapshot | null = null;
    let actionSummary = '';
    if (plan.action === 'create' && plan.targetPath && plan.content !== undefined) {
      snap = await captureSnapshot('create_file', { path: plan.targetPath });
      const res = await executeTool('create_file', { path: plan.targetPath, content: plan.content });
      actionSummary = res.output;
      if (snap && !res.output.startsWith('Tool error') && !res.output.startsWith('Blocked')) {
        touched.add(plan.targetPath);
        await host.recordSnapshots([snap]);
      }
    } else if (plan.action === 'edit' && plan.targetPath && plan.oldText && plan.newText !== undefined) {
      snap = await captureSnapshot('edit_file', { path: plan.targetPath });
      const res = await executeTool('edit_file', { path: plan.targetPath, oldText: plan.oldText, newText: plan.newText });
      actionSummary = res.output;
      if (snap && !res.output.startsWith('Tool error') && !res.output.startsWith('Error:')) {
        touched.add(plan.targetPath);
        await host.recordSnapshots([snap]);
      }
    } else if (plan.action === 'command' && plan.command) {
      actionSummary = await runStreamingTerminal(`probe_cmd_${ledger.iteration}`, plan.command, root, undefined, 45000);
    } else {
      actionSummary = 'No valid single-step action produced.';
    }

    ledger.phase = 'VERIFY';
    await writeProbeLedger(ledger);
    setStatus(`Probe #${ledger.iteration}: verifying indicator...`, 'VERIFY');
    const cmd = plan.indicatorCommand && plan.indicatorCommand !== 'null' ? plan.indicatorCommand : idx.testCommand;
    const evidence = cmd
      ? await withSpan('probe.verify', { cmd }, () => runStreamingTerminal(`probe_verify_${ledger.iteration}`, cmd, root, undefined, 45000))
      : (await executeTool('get_diagnostics', plan.targetPath ? { path: plan.targetPath } : {})).output;

    ledger.phase = 'ADAPT';
    await writeProbeLedger(ledger);
    setStatus(`Probe #${ledger.iteration}: evaluating evidence (keep / adjust / revert)...`, 'ADAPT');
    const adaptRaw = await withSpan('probe.adapt', { iteration: ledger.iteration }, () => client.completeOnce(modelId, [
      { role: 'system', content: 'Compare the prediction against the actual evidence. Reply ONLY with JSON: {"decision":"keep|adjust|revert","reason":"1 concise sentence","done":true|false}. Choose "revert" if the change broke tests/build or disproved the prediction.' },
      { role: 'user', content: `Problem: ${problem}\nPrediction: ${prediction}\nAction: ${actionSummary}\nEvidence:\n${(evidence || '').slice(-2400)}` },
    ], signal, 0.1));

    const adapt = parseJsonBlock<RawAdaptDecision>(adaptRaw) ?? { decision: 'keep', reason: 'Applied small change.', done: false };
    const decision = adapt.decision === 'revert' ? 'reverted' : adapt.decision === 'adjust' ? 'adjusted' : 'kept';
    if (decision === 'reverted' && snap) {
      await revertSnapshots([snap]);
      await appendProblemFaced({ taskTitle: problem, attempt: ledger.iteration, problem: `Prediction disproved: ${prediction}`, solution: adapt.reason || 'Reverted snapshot.' });
    } else {
      await appendWorkLog({ phase: 'PROBE', action: `${decision.toUpperCase()}: ${problem}`, detail: adapt.reason || actionSummary });
    }

    ledger.entries.push({ iteration: ledger.iteration, problem, prediction, indicator, actionSummary, outcome: decision, evidence: (evidence || '').slice(-500) });
    postInfo(`**Probe #${ledger.iteration} — ${decision.toUpperCase()}**: ${adapt.reason || actionSummary}`);
    if (adapt.done) {
      ledger.phase = 'DONE';
      await clearProbeLedger();
      return { handled: true, touchedFiles: [...touched], summary: `Probe completed in ${ledger.iteration} iteration(s): ${adapt.reason || 'goal satisfied'}.` };
    }
  }

  ledger.phase = 'DONE';
  await clearProbeLedger();
  return { handled: true, touchedFiles: [...touched], summary: `Probe finished ${ledger.entries.length} iteration(s).` };
}
