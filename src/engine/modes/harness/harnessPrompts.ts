import { HarnessTicket } from './harnessPad';

export function buildPmPrompt(requestText: string, feedback?: string): string {
  return [
    'You are #product_manager in Harness Mode.',
    'Expand the user request into a complete, unambiguous PRD saved to `.studio_companion/scratch_pad/harness/01_prd.md`.',
    'Include: Goal, User Stories, Functional Requirements, Edge Cases, Explicit Assumptions, and Acceptance Criteria.',
    'You have NO access to source code—focus purely on requirements.',
    `User Request:\n${requestText}`,
    feedback ? `User Feedback on Previous Draft:\n${feedback}` : '',
  ].filter(Boolean).join('\n\n');
}

export function buildQaPlanPrompt(prdText: string): string {
  return [
    'You are #qa_manager in Harness Mode.',
    'Design an enterprise-grade QA test strategy & acceptance matrix BEFORE any code is written.',
    'Write it to `.studio_companion/scratch_pad/harness/02_qa_plan.md`.',
    'Specify which specialist testers are required (`unit_tester`, `playwright_tester`, `cucumber_tester`) and exact test scenarios derived strictly from the PRD.',
    `Approved PRD (01_prd.md):\n${prdText}`,
  ].join('\n\n');
}

export function buildArchitectPrompt(prdText: string, qaPlanText: string, projectIndex: string): string {
  return [
    'You are #architect in Harness Mode.',
    'Read `.studio_companion/scratch_pad/project_pad/_index.md` (and relevant directory pads if needed) to understand existing code.',
    'Write `.studio_companion/scratch_pad/harness/03_architecture.md` AND `.studio_companion/scratch_pad/harness/03_contracts.md`.',
    'In `03_contracts.md`, lock interfaces/APIs/types and include a ```json block with `dev_tickets`: `[{"personaId":"backend_python|frontend_ts","title":"...","targetFiles":["..."]}]`.',
    projectIndex ? `Project Pad Index:\n${projectIndex.slice(0, 1800)}` : '',
    `Approved PRD:\n${prdText.slice(0, 2000)}`,
    `QA Plan:\n${qaPlanText.slice(0, 1600)}`,
  ].filter(Boolean).join('\n\n');
}

export function buildDevTicketPrompt(
  ticket: HarnessTicket,
  prdText: string,
  archText: string,
  contractsText: string,
  fixNote?: string
): string {
  return [
    `Execute your assigned specialist dev ticket as #${ticket.personaId}:`,
    `Ticket: ${ticket.title}`,
    ticket.targetFiles.length ? `Target Files: ${ticket.targetFiles.join(', ')}` : '',
    'Follow 03_architecture.md and 03_contracts.md strictly. Keep files modular (<= 180 lines).',
    `PRD Summary:\n${prdText.slice(0, 1200)}`,
    `Architecture:\n${archText.slice(0, 1400)}`,
    `Contracts:\n${contractsText.slice(0, 1400)}`,
    fixNote ? `QA FAILURE TO FIX:\n${fixNote}` : '',
  ].filter(Boolean).join('\n\n');
}

export function buildTesterPrompt(
  testerId: string,
  prdText: string,
  qaPlanText: string
): string {
  return [
    `You are #${testerId} under #qa_manager.`,
    'Author and run tests strictly from 01_prd.md and 02_qa_plan.md. Do NOT inspect application source code.',
    'Report exact pass/fail results and failing assertions clearly.',
    `PRD:\n${prdText.slice(0, 1500)}`,
    `QA Plan:\n${qaPlanText.slice(0, 1800)}`,
  ].join('\n\n');
}
