import { HarnessTicket } from './harnessPad';
import { HarnessSegment } from './harnessSegments';
import { getEffectiveMaxFileLines } from '../../../core/permissions/fileLimitGuard';

export function buildPmPrompt(requestText: string, feedback?: string, extraContext = ''): string {
  return [
    'You are #product_manager in Harness Mode.',
    'Expand ONLY the User Request below into a complete, unambiguous PRD saved to `.studio_companion/scratch_pad/harness/01_prd.md`.',
    'Include: Goal, User Stories, Functional Requirements, Edge Cases, Explicit Assumptions, and Acceptance Criteria.',
    'You have NO access to source code—focus purely on requirements. Do NOT let background workspace context override what the user asked for.',
    `User Request:\n${requestText}`,
    extraContext ? `Workspace & Conversation Context (background only — do NOT override User Request):\n${extraContext.slice(0, 2200)}` : '',
    feedback ? `User Feedback on Previous Draft:\n${feedback}` : '',
  ].filter(Boolean).join('\n\n');
}

export function buildQaPlanPrompt(prdText: string): string {
  return [
    'You are #qa_manager in Harness Mode.',
    'Design a concise QA test strategy & acceptance matrix BEFORE any code is written (keep `02_qa_plan.md` compact, ~2-4 KB, so tester context stays small).',
    'Write it to `.studio_companion/scratch_pad/harness/02_qa_plan.md`.',
    'Specify which specialist testers are required (`unit_tester`, `playwright_tester`, `cucumber_tester`) and ONLY concrete, code-testable scenarios (endpoints, functions, error codes, UI flows)—NEVER meta-process items like "completion check", "test execution command", or "test output clarity".',
    `Approved PRD (01_prd.md):\n${prdText}`,
  ].join('\n\n');
}

export function buildArchitectPrompt(prdText: string, qaPlanText: string, projectIndex: string): string {
  return [
    'You are #architect in Harness Mode.',
    'Read `.studio_companion/scratch_pad/project_pad/_index.md` (and relevant directory pads if needed) to understand existing code.',
    'Write `.studio_companion/scratch_pad/harness/03_architecture.md` AND `.studio_companion/scratch_pad/harness/03_contracts.md`.',
    `Provide an overall living architecture in \`03_architecture.md\` including \`\`\`mermaid diagrams (component/flow) and be willing to adjust it if implementation discoveries require changes. In \`03_contracts.md\`, keep every code file under ${getEffectiveMaxFileLines()} lines, lock exact module/import paths, exported symbol names, and API/type signatures (so testers can import real code directly), and include a \`\`\`json block with \`dev_tickets\`: \`[{"personaId":"backend_python|frontend_ts","title":"...","targetFiles":["..."]}]\`.`,
    projectIndex ? `Project Pad Index:\n${projectIndex.slice(0, 1800)}` : '',
    `Approved PRD:\n${prdText.slice(0, 2000)}`,
    `QA Plan:\n${qaPlanText.slice(0, 1600)}`,
  ].filter(Boolean).join('\n\n');
}

export function buildQaSegmentPrompt(prdText: string, qaPlanText: string, archText: string, contractsText: string, humanGuidance = ''): string {
  return [
    'You are #qa_manager in Harness Mode.',
    'Apply the One-Feature Rule: find the SMALLEST logical part that should work first, then order small incremental segments to evolve the feature step-by-step (never one-shot full software).',
    'Write `.studio_companion/scratch_pad/harness/03_segments.md` containing a ```json block:',
    '`{"confused":false,"question":"","options":[],"segments":[{"id":"seg_1","title":"Smallest working slice","personaId":"backend_python|frontend_ts","testerId":"unit_tester|playwright_tester|cucumber_tester","targetFiles":["..."],"acceptance":"...","testFocus":"..."}]}`',
    'If requirements or ordering are ambiguous/confusing, set `"confused":true` with a clear `"question"` and 2-4 `"options"` so the human can decide which segment comes first.',
    humanGuidance ? `Human Decision:\n${humanGuidance}` : '',
    `PRD:\n${prdText.slice(0, 1400)}`,
    `QA Plan:\n${qaPlanText.slice(0, 1200)}`,
    `Architecture:\n${archText.slice(0, 1400)}`,
    `Contracts:\n${contractsText.slice(0, 1400)}`,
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
    `Execute ONLY this small segment/ticket as #${ticket.personaId} (One-Feature Rule — do not touch unrelated files):`,
    `Segment/Ticket: ${ticket.title}`,
    ticket.targetFiles.length ? `Target Files: ${ticket.targetFiles.join(', ')}` : '',
    `Architecture & contracts live at \`.studio_companion/scratch_pad/harness/03_architecture.md\` and \`.studio_companion/scratch_pad/harness/03_contracts.md\`. Keep every code file under ${getEffectiveMaxFileLines()} lines with clear naming and ZERO comments or docstrings (no //, #, /* */, triple-quoted docstrings, or JSDoc).`,
    'Code Flow & Separation of Concerns: Keep each function short (~15-25 lines) at one level of abstraction —keep the happy path unindented using early-return guard clauses (no `else` after `return`/`raise`), extract inner branches/loops into named helpers, and never dump validation, I/O, and error mapping into one method. Every function/class name must match what a reader expects—no hidden side effects or clever tricks.',
    'If implementation reveals a flaw or constraint in `03_architecture.md`, report `ARCH_ADJUSTMENT_NEEDED: <reason>` so Architect can adjust.',
    `PRD Summary:\n${prdText.slice(0, 1200)}`,
    `Architecture:\n${archText.slice(0, 1800)}`,
    `Contracts:\n${contractsText.slice(0, 1800)}`,
    fixNote ? `QA/Test Feedback to Iterate On:\n${fixNote}` : '',
  ].filter(Boolean).join('\n\n');
}

export function buildTesterPrompt(
  testerId: string,
  prdText: string,
  qaPlanText: string,
  contractsText = '',
  segment?: HarnessSegment,
  runOnly = false
): string {
  const segScope = segment
    ? `CURRENT SEGMENT ONLY (${segment.id}: ${segment.title}):\n- Acceptance: ${segment.acceptance}\n- Test Focus: ${segment.testFocus}\nWrite/run small incremental tests ONLY for this segment—do NOT write full-software tests in one shot.`
    : 'Write tests in the project test directory (e.g. `tests/` or `backend/tests/`).';
  return [
    `You are #${testerId} under #qa_manager.`,
    segScope,
    runOnly
      ? 'Run the segment tests now via `run_tests` (or `run_terminal`) and verify whether the implementation passes.'
      : 'Write focused, short tests (one behavior per test, clear Arrange-Act-Assert flow, scenario-based test names, small setup helpers—no giant tests or clever abstractions) in the test directory (NEVER inside `.studio_companion/`). Every test MUST import and call real project symbols/endpoints from `03_contracts.md` (NEVER assert on hardcoded local variables or fake flows). Do NOT inspect application source code.',
    'End your final response with `RESULT: PASS` or `RESULT: FAIL` and exact failing assertions if any.',
    `PRD:\n${prdText.slice(0, 1200)}`,
    `QA Plan:\n${qaPlanText.slice(0, 1200)}`,
    contractsText ? `Contracts (03_contracts.md):\n${contractsText.slice(0, 1400)}` : '',
  ].filter(Boolean).join('\n\n');
}

export function buildSegmentRescuePrompt(seg: HarnessSegment, failureOut: string, prdText: string, archText: string): string {
  return [
    'You are #architect collaborating with #qa_manager after a failed segment was rolled back.',
    `Failed Segment: ${seg.id} — ${seg.title} (files: ${seg.targetFiles.join(', ') || 'unspecified'})`,
    `Failure Output:\n${failureOut.slice(0, 1400)}`,
    '1. Review what was discovered and adjust `.studio_companion/scratch_pad/harness/03_architecture.md` (updating its Mermaid diagrams if structure changes) or `03_contracts.md` if the architecture needs adaptation.',
    '2. Provide concrete, minimal guidance for Dev & Tester to pass this segment cleanly on retry, OR explain clearly why it cannot proceed without human input.',
    `PRD:\n${prdText.slice(0, 1000)}`,
    `Current Architecture:\n${archText.slice(0, 1400)}`,
  ].join('\n\n');
}
