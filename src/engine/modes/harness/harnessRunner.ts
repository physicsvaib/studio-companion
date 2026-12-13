import { DEFAULT_STREAM_BATCH_INTERVAL_MS, resolveClampedInt } from '../../../core/config/contextConfigTypes';
import * as vscode from 'vscode';
import { LMStudioClient } from '../../../infra/llm/client';
import { ChatMessage, ToolCall } from '../../../infra/llm/types';
import { DiffContentProvider } from '../../../tools/diffProvider';
import { ensureProjectPadReady, runProjectRead } from '../../../infra/storage/projectPad';
import { getPersonaById } from '../../../personas/personas';
import { AgentCallbacks, runAgentLoop } from '../../loop/loop';
import { createStreamBatcher } from '../../loop/streamBatcher';
import {
  HarnessCheckpoint, HarnessStage, appendHarnessReceipt, clearHarnessFiles,
  isContinueCommand, parseHarnessDevTickets, parseHarnessTesterIds,
  readHarnessCheckpoint, readHarnessFile, writeHarnessCheckpoint, writeHarnessFile,
} from './harnessPad';
import {
  buildArchitectPrompt, buildDevTicketPrompt, buildPmPrompt, buildQaPlanPrompt, buildTesterPrompt,
} from './harnessPrompts';

export interface HarnessHost {
  client: LMStudioClient;
  diffProvider: DiffContentProvider;
  modelId: string;
  signal: AbortSignal;
  post: (msg: unknown) => void;
  requestApproval: (call: ToolCall) => Promise<boolean>;
  requestGateApproval: (title: string, question: string, preview: string) => Promise<{ approved: boolean; feedback: string }>;
}

const STAGE_ORDER: HarnessStage[] = ['project_map', 'pm', 'gate1', 'qa_plan', 'architect', 'gate2', 'dev', 'qa', 'done'];
const stageAtLeast = (cur: HarnessStage, target: HarnessStage) => STAGE_ORDER.indexOf(cur) >= STAGE_ORDER.indexOf(target);

function emitStage(host: HarnessHost, idx: number, title: string, detail: string, attempt = 1) {
  host.post({ type: 'expressProgress', taskIndex: idx, totalTasks: 6, title, attempt });
  host.post({ type: 'agentStatus', status: `${title} — ${detail}`, phase: 'HARNESS' });
  host.post({ type: 'info', message: `**${title}**: ${detail}` });
}

async function runPersonaStage(host: HarnessHost, personaId: string, prompt: string, phaseLabel: string): Promise<string> {
  const persona = await getPersonaById(personaId);
  const batcher = createStreamBatcher(host.post, resolveClampedInt(null, vscode.workspace.getConfiguration('studioCompanion').get<number>('streamBatchIntervalMs'), DEFAULT_STREAM_BATCH_INTERVAL_MS, 0, 250));
  let lastText = '';
  const callbacks: AgentCallbacks = {
    onStatus: (s) => host.post({ type: 'agentStatus', status: `[${phaseLabel}] ${s}`, phase: 'HARNESS' }),
    onReasoning: (d) => batcher.pushReasoning(d),
    onToken: (d) => batcher.pushToken(d),
    onAssistantTurnEnd: (c) => { batcher.flush(); if (c.trim()) lastText = c.trim(); host.post({ type: 'assistantTurnEnd' }); },
    onToolStart: (c, req, diff, reason, esc) => {
      batcher.flush();
      host.post({ type: 'agentStatus', status: `[${phaseLabel}] Calling ${c.function.name}...`, phase: 'HARNESS' });
      host.post({ type: 'toolStart', call: c, requiresApproval: req, previewDiff: diff, guardrailReason: reason, isEscalation: esc });
    },
    onToolOutput: (id, chunk) => batcher.pushToolOutput(id, chunk),
    onToolFinish: (id, res, diff) => { batcher.flush(); host.post({ type: 'toolFinish', callId: id, result: res, diff }); },
    onSnapshots: () => {},
    onUsage: () => {},
    onMaxStepsReached: (limit) => { batcher.flush(); host.post({ type: 'info', message: `⚠️ [${phaseLabel}] Hit maxAgentSteps (${limit}). Say **continue** to resume from this checkpoint.` }); },
    requestApproval: host.requestApproval,
  };
  try {
    await runAgentLoop(host.client, host.diffProvider, persona?.model || host.modelId, 'harness', [{ role: 'user', content: prompt } as ChatMessage], host.signal, callbacks, 'standard', persona);
  } finally {
    batcher.dispose();
  }
  return lastText;
}

export async function runHarnessWorkflow(host: HarnessHost, rawInput: string): Promise<void> {
  const existingCp = await readHarnessCheckpoint();
  const resuming = isContinueCommand(rawInput) && Boolean(existingCp && existingCp.stage !== 'done');
  if (isContinueCommand(rawInput) && !resuming) {
    host.post({ type: 'info', message: 'No unfinished Harness checkpoint found to continue. Send a task prompt to start a new Harness run.' });
    return;
  }

  let cp: HarnessCheckpoint = resuming && existingCp
    ? existingCp
    : { requestText: rawInput, stage: 'project_map', completedDevTickets: 0, completedTesters: [], updatedAt: new Date().toISOString() };
  const saveCp = (patch: Partial<HarnessCheckpoint>) => { cp = { ...cp, ...patch, updatedAt: new Date().toISOString() }; return writeHarnessCheckpoint(cp); };

  if (resuming) {
    host.post({ type: 'info', message: `Resuming Harness from checkpoint **${cp.stage}** (Dev tickets done: ${cp.completedDevTickets}).` });
  } else {
    await clearHarnessFiles();
    await writeHarnessFile('00_request.md', `# User Request\n\n${cp.requestText}`);
    await saveCp({ stage: 'project_map' });
  }

  emitStage(host, 0, 'Manager · Project Map', 'Scanning workspace & updating project_pad map...');
  const projectIndex = await ensureProjectPadReady(host.client, host.modelId, (s) => host.post({ type: 'agentStatus', status: `Manager: ${s}`, phase: 'HARNESS' }), host.signal);
  if (host.signal.aborted) return;

  if (!stageAtLeast(cp.stage, 'qa_plan')) {
    await saveCp({ stage: 'pm' });
    let pmFeedback = '';
    for (let rev = 0; rev < 3 && !host.signal.aborted; rev++) {
      if (cp.stage === 'pm' || rev > 0) {
        emitStage(host, 1, 'PM (#product_manager)', 'Drafting PRD & acceptance criteria into 01_prd.md...', rev + 1);
        const pmOut = await runPersonaStage(host, 'product_manager', buildPmPrompt(cp.requestText, pmFeedback), 'PM · Drafting PRD');
        if (!(await readHarnessFile('01_prd.md'))) await writeHarnessFile('01_prd.md', pmOut);
        await saveCp({ stage: 'gate1' });
      }
      if (host.signal.aborted) return;
      const prd = await readHarnessFile('01_prd.md');
      host.post({ type: 'agentStatus', status: 'Manager: Waiting for Gate 1 PRD approval...', phase: 'HARNESS' });
      const gate1 = await host.requestGateApproval('Harness Gate 1 · Approve PRD', 'Manager: Review the PRD before QA & Architecture planning.', prd.slice(0, 1200));
      if (gate1.approved) break;
      pmFeedback = gate1.feedback || 'Refine requirements and clarify acceptance criteria.';
      await saveCp({ stage: 'pm' });
    }
    if (host.signal.aborted) return;
    await saveCp({ stage: 'qa_plan' });
  }

  const prdText = await readHarnessFile('01_prd.md');
  if (!stageAtLeast(cp.stage, 'architect')) {
    emitStage(host, 2, 'QA Manager (#qa_manager)', 'Planning test cases & verification matrix in 02_qa_plan.md...');
    const qaOut = await runPersonaStage(host, 'qa_manager', buildQaPlanPrompt(prdText), 'QA Manager · Test Plan');
    if (!(await readHarnessFile('02_qa_plan.md'))) await writeHarnessFile('02_qa_plan.md', qaOut);
    if (host.signal.aborted) return;
    await saveCp({ stage: 'architect' });
  }

  const qaPlanText = await readHarnessFile('02_qa_plan.md');
  if (!stageAtLeast(cp.stage, 'gate2')) {
    emitStage(host, 3, 'Architect (#architect)', 'Designing architecture & splitting dev tickets into 03_architecture.md / 03_contracts.md...');
    const archOut = await runPersonaStage(host, 'architect', buildArchitectPrompt(prdText, qaPlanText, projectIndex), 'Architect · Designing');
    if (!(await readHarnessFile('03_architecture.md'))) await writeHarnessFile('03_architecture.md', archOut);
    if (host.signal.aborted) return;
    await saveCp({ stage: 'gate2' });
  }

  const archText = await readHarnessFile('03_architecture.md');
  const contractsText = (await readHarnessFile('03_contracts.md')) || archText;
  if (!stageAtLeast(cp.stage, 'dev')) {
    host.post({ type: 'agentStatus', status: 'Manager: Waiting for Gate 2 Architecture & QA approval...', phase: 'HARNESS' });
    const gate2 = await host.requestGateApproval('Harness Gate 2 · Approve Architecture & QA Plan', 'Manager: Approve Architecture & QA Plan to start specialist devs?', `${archText.slice(0, 800)}\n\n---\n${qaPlanText.slice(0, 600)}`);
    if (!gate2.approved || host.signal.aborted) {
      host.post({ type: 'info', message: 'Harness paused at Gate 2. Say **continue** anytime to resume from Gate 2.' });
      return;
    }
    await saveCp({ stage: 'dev' });
  }

  const devTickets = parseHarnessDevTickets(contractsText);
  for (let i = cp.completedDevTickets; i < devTickets.length; i++) {
    if (host.signal.aborted) return;
    const ticket = devTickets[i];
    emitStage(host, 4, `Dev (#${ticket.personaId}) · Ticket ${i + 1}/${devTickets.length}`, `Implementing: ${ticket.title}`);
    const out = await runPersonaStage(host, ticket.personaId, buildDevTicketPrompt(ticket, prdText, archText, contractsText), `Dev ${i + 1}/${devTickets.length} · #${ticket.personaId}`);
    await appendHarnessReceipt('04_dev_receipts.md', `## ${ticket.personaId}: ${ticket.title}\n${out.slice(0, 500)}`);
    await saveCp({ completedDevTickets: i + 1 });
  }
  await saveCp({ stage: 'qa' });

  const testerIds = parseHarnessTesterIds(qaPlanText);
  for (const testerId of testerIds) {
    if (cp.completedTesters.includes(testerId)) continue;
    for (let attempt = 1; attempt <= 3 && !host.signal.aborted; attempt++) {
      emitStage(host, 5, `QA (#${testerId}) · Verification`, `Running tests & ironing out issues (attempt ${attempt}/3)...`, attempt);
      const testOut = await runPersonaStage(host, testerId, buildTesterPrompt(testerId, prdText, qaPlanText), `QA · #${testerId} (${attempt}/3)`);
      await appendHarnessReceipt('05_qa_report.md', `## ${testerId} (Attempt ${attempt})\n${testOut.slice(0, 600)}`);
      const failed = /\b(fail|failed|error|assertionerror)\b/i.test(testOut) && !/\b0 failed\b/i.test(testOut);
      if (!failed) { await saveCp({ completedTesters: [...cp.completedTesters, testerId] }); break; }
      if (attempt === 3) {
        host.post({ type: 'error', message: `Harness escalated: #${testerId} failed after 3 attempts. Fix or say **continue** to retry QA.` });
        return;
      }
      const fixTarget = devTickets[0];
      emitStage(host, 4, `Dev (#${fixTarget.personaId}) · QA Fix`, `Fixing failures reported by #${testerId}...`, attempt);
      await runPersonaStage(host, fixTarget.personaId, buildDevTicketPrompt(fixTarget, prdText, archText, contractsText, testOut.slice(0, 1000)), `Fix · #${fixTarget.personaId}`);
    }
  }

  await saveCp({ stage: 'done' });
  await runProjectRead(host.client, host.modelId, (s) => host.post({ type: 'agentStatus', status: `Manager: ${s}`, phase: 'HARNESS' }), host.signal);
  host.post({ type: 'info', message: 'Harness Mode completed: PRD, QA Plan, Architecture, Implementation, and QA Verification finished.' });
}
