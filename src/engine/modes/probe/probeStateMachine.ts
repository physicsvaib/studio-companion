import { withSpan } from '../../../core/logging/tracer';
import { getEffectiveMaxFileLines } from '../../../core/permissions/fileLimitGuard';
import { LMStudioClient } from '../../../infra/llm/client';
import { appendProblemFaced, appendWorkLog } from '../../../infra/storage/scratchpad';
import { getTerminalTimeoutMs, runStreamingTerminal } from '../../../tools/terminalExec';
import { executeTool, FileSnapshot, revertSnapshots } from '../../../tools/tools';
import { buildWorkspaceIndex } from '../auto/workspaceIndex';
import { clearProbeLedger, formatProbeHistory, ProbeLedger, writeProbeLedger } from './probeLedger';
import { executeProbeAction, parseJsonBlock, RawAdaptDecision, RawProbePlan, readCandidateSnippets } from './probeSteps';

export interface ProbeMachineHost {
  client: LMStudioClient;
  modelId: string;
  root: string;
  signal: AbortSignal;
  post: (msg: unknown) => void;
  recordSnapshots: (snapshots: FileSnapshot[]) => Promise<void>;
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
  const ledger: ProbeLedger = resumeLedger ?? { goal, phase: 'PREDICT', iteration: 0, maxIterations: 5, entries: [], updatedAt: Date.now() };
  const touched = new Set<string>();
  const candidateList = Object.keys(idx.preloadedFiles).length ? Object.keys(idx.preloadedFiles) : idx.workspaceFiles;
  const snippets = readCandidateSnippets(root, candidateList);

  while (ledger.iteration < ledger.maxIterations && !signal.aborted) {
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
    const { snap, actionSummary } = await executeProbeAction(plan, ledger.iteration, root, touched, host.recordSnapshots);

    ledger.phase = 'VERIFY';
    await writeProbeLedger(ledger);
    setStatus(`Probe #${ledger.iteration}: verifying indicator...`, 'VERIFY');
    const cmd = plan.indicatorCommand && plan.indicatorCommand !== 'null' ? plan.indicatorCommand : idx.testCommand;
    const evidence = cmd
      ? await withSpan('probe.verify', { cmd }, async () => runStreamingTerminal(`probe_verify_${ledger.iteration}`, cmd, root, undefined, await getTerminalTimeoutMs()))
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
