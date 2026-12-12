import { LMStudioClient } from '../lmstudio/client';
import { ChatMessage, ToolCall } from '../lmstudio/types';
import { DiffContentProvider } from './diffProvider';
import { ensureProjectPadReady, runProjectRead } from './projectPad';
import { getPersonaById } from './personas';
import { AgentCallbacks, runAgentLoop } from './loop';
import {
  appendHarnessReceipt,
  clearHarnessFiles,
  parseHarnessDevTickets,
  parseHarnessTesterIds,
  readHarnessFile,
  writeHarnessFile,
} from './harnessPad';
import {
  buildArchitectPrompt,
  buildDevTicketPrompt,
  buildPmPrompt,
  buildQaPlanPrompt,
  buildTesterPrompt,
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

async function runPersonaStage(
  host: HarnessHost,
  personaId: string,
  prompt: string,
  phaseLabel: string
): Promise<string> {
  const persona = await getPersonaById(personaId);
  let lastText = '';
  const callbacks: AgentCallbacks = {
    onStatus: (s) => host.post({ type: 'agentStatus', status: `[${phaseLabel}] ${s}`, phase: 'HARNESS' }),
    onReasoning: (d) => host.post({ type: 'reasoningToken', delta: d }),
    onToken: (d) => host.post({ type: 'streamToken', delta: d }),
    onAssistantTurnEnd: (c) => { if (c.trim()) lastText = c.trim(); host.post({ type: 'assistantTurnEnd' }); },
    onToolStart: (c, req, diff, reason, esc) => host.post({ type: 'toolStart', call: c, requiresApproval: req, previewDiff: diff, guardrailReason: reason, isEscalation: esc }),
    onToolFinish: (id, res, diff) => host.post({ type: 'toolFinish', callId: id, result: res, diff }),
    onSnapshots: () => { /* Tracked in receipts */ },
    onUsage: () => { /* Phase-scoped */ },
    onMaxStepsReached: (limit) => host.post({ type: 'info', message: `⚠️ [${phaseLabel}] Reached maxAgentSteps limit (${limit}). Increase "studioCompanion.maxAgentSteps" or .studio_companion/config/context_config.json -> max_agent_steps.` }),
    requestApproval: host.requestApproval,
  };
  const history: ChatMessage[] = [{ role: 'user', content: prompt }];
  await runAgentLoop(host.client, host.diffProvider, persona?.model || host.modelId, 'harness', history, host.signal, callbacks, 'standard', persona);
  return lastText;
}

export async function runHarnessWorkflow(host: HarnessHost, requestText: string): Promise<void> {
  await clearHarnessFiles();
  await writeHarnessFile('00_request.md', `# User Request\n\n${requestText}`);

  host.post({ type: 'agentStatus', status: 'Manager: Building/checking project_pad map...', phase: 'HARNESS' });
  const projectIndex = await ensureProjectPadReady(host.client, host.modelId, (s) => host.post({ type: 'agentStatus', status: s, phase: 'HARNESS' }), host.signal);

  let pmFeedback = '';
  for (let rev = 0; rev < 3 && !host.signal.aborted; rev++) {
    const pmOut = await runPersonaStage(host, 'product_manager', buildPmPrompt(requestText, pmFeedback), 'PM · PRD');
    const prd = (await readHarnessFile('01_prd.md')) || pmOut;
    if (!(await readHarnessFile('01_prd.md'))) await writeHarnessFile('01_prd.md', prd);
    const gate1 = await host.requestGateApproval('Harness Gate 1 · Approve PRD', 'Manager: Review the PRD before QA & Architecture planning.', prd.slice(0, 1200));
    if (gate1.approved) break;
    pmFeedback = gate1.feedback || 'Refine requirements and clarify acceptance criteria.';
  }
  if (host.signal.aborted) return;

  const prdText = await readHarnessFile('01_prd.md');
  const qaOut = await runPersonaStage(host, 'qa_manager', buildQaPlanPrompt(prdText), 'QA Manager · Test Plan');
  if (!(await readHarnessFile('02_qa_plan.md'))) await writeHarnessFile('02_qa_plan.md', qaOut);
  const qaPlanText = await readHarnessFile('02_qa_plan.md');

  const archOut = await runPersonaStage(host, 'architect', buildArchitectPrompt(prdText, qaPlanText, projectIndex), 'Architect · Design');
  if (!(await readHarnessFile('03_architecture.md'))) await writeHarnessFile('03_architecture.md', archOut);
  const archText = await readHarnessFile('03_architecture.md');
  const contractsText = (await readHarnessFile('03_contracts.md')) || archText;

  const gate2 = await host.requestGateApproval('Harness Gate 2 · Approve Architecture & QA Plan', 'Manager: Approve Architecture & QA Test Plan to start specialist devs?', `${archText.slice(0, 800)}\n\n---\n${qaPlanText.slice(0, 600)}`);
  if (!gate2.approved || host.signal.aborted) {
    host.post({ type: 'info', message: 'Harness paused at Gate 2.' });
    return;
  }

  const devTickets = parseHarnessDevTickets(contractsText);
  for (const ticket of devTickets) {
    if (host.signal.aborted) return;
    const out = await runPersonaStage(host, ticket.personaId, buildDevTicketPrompt(ticket, prdText, archText, contractsText), `Dev · #${ticket.personaId}`);
    await appendHarnessReceipt('04_dev_receipts.md', `## ${ticket.personaId}: ${ticket.title}\n${out.slice(0, 500)}`);
  }

  const testerIds = parseHarnessTesterIds(qaPlanText);
  for (const testerId of testerIds) {
    for (let attempt = 1; attempt <= 3 && !host.signal.aborted; attempt++) {
      const testOut = await runPersonaStage(host, testerId, buildTesterPrompt(testerId, prdText, qaPlanText), `QA · #${testerId} (${attempt}/3)`);
      await appendHarnessReceipt('05_qa_report.md', `## ${testerId} (Attempt ${attempt})\n${testOut.slice(0, 600)}`);
      const failed = /\b(fail|failed|error|assertionerror)\b/i.test(testOut) && !/\b0 failed\b/i.test(testOut);
      if (!failed) break;
      if (attempt === 3) {
        host.post({ type: 'error', message: `Harness escalated: #${testerId} failed after 3 attempts. Check .studio_companion/harness_scratch_pad/05_qa_report.md.` });
        return;
      }
      const fixTarget = devTickets[0];
      await runPersonaStage(host, fixTarget.personaId, buildDevTicketPrompt(fixTarget, prdText, archText, contractsText, testOut.slice(0, 1000)), `Fix · #${fixTarget.personaId}`);
    }
  }

  await runProjectRead(host.client, host.modelId, (s) => host.post({ type: 'agentStatus', status: s, phase: 'HARNESS' }), host.signal);
  host.post({ type: 'info', message: 'Harness Mode completed: PRD, QA Plan, Architecture, Implementation, and QA Verification finished.' });
}
