export function buildQaPlanPrompt(prdText: string): string {
  return [
    'You are #qa_manager in Harness Mode.',
    'Design a concise QA test strategy & acceptance matrix BEFORE any code is written (keep `02_qa_plan.md` compact, ~2-4 KB, so tester context stays small).',
    'Write it to `.studio_companion/scratch_pad/harness/02_qa_plan.md`.',
    'Specify which specialist testers are required (`unit_tester`, `playwright_tester`, `cucumber_tester`) and ONLY concrete, code-testable scenarios (endpoints, functions, error codes, UI flows)—NEVER meta-process items like "completion check", "test execution command", or "test output clarity".',
    `Approved PRD (01_prd.md):\n${prdText}`,
  ].join('\n\n');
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
