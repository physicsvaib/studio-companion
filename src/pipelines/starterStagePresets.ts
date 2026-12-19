import { PipelineStage } from './pipelineInterfaces';

export const TDD_STRICT_STAGES: PipelineStage[] = [
  {
    id: 'write-tests',
    state: 'RED_TESTS',
    name: 'Write Failing Tests',
    persona: 'unit_tester',
    modelTier: 'primary',
    prompt: 'Write failing unit tests for this request (do not edit src/):\n\n{{request}}',
    sandbox: {
      writablePaths: ['tests/**', 'test/**', 'src/test/**', '**/*.test.*', '**/*.spec.*'],
      terminalAllowlist: ['npm test', 'npx vitest', 'npx jest', 'pytest', 'cargo test', 'go test'],
      maxSteps: 10,
    },
    gate: 'none',
    onFailure: 'stop',
  },
  {
    id: 'implement',
    state: 'GREEN_IMPLEMENT',
    name: 'Implement & Pass Tests',
    modelTier: 'primary',
    prompt: 'Implement the code to satisfy the failing tests and run tests to verify.\n\nRequest:\n{{request}}\n\nTest Stage Notes:\n{{prev_output}}',
    sandbox: { writablePaths: ['src/**', 'lib/**', 'app/**'], maxSteps: 16 },
    onFailure: 'loop_prev',
    maxRetries: 2,
  },
];

export const SECURITY_AUDIT_STAGES: PipelineStage[] = [
  {
    id: 'audit',
    state: 'AUDIT',
    name: 'Read-Only Security Audit',
    modelTier: 'primary',
    prompt: 'Perform a thorough read-only security audit for:\n\n{{request}}\n\nList concrete vulnerabilities, file paths, line ranges, and remediations.',
    sandbox: { readOnly: true, allowTerminal: false, maxSteps: 10 },
    gate: 'none',
    onFailure: 'stop',
  },
];

export const REVIEW_FIX_STAGES: PipelineStage[] = [
  {
    id: 'review',
    state: 'REVIEW',
    name: 'Code Review',
    persona: 'architect',
    modelTier: 'primary',
    prompt: 'Inspect the codebase and produce a concise fix plan for:\n\n{{request}}',
    sandbox: { readOnly: true, allowTerminal: false, maxSteps: 8 },
    gate: 'approval',
    onFailure: 'stop',
  },
  {
    id: 'apply-fix',
    state: 'APPLY_FIX',
    name: 'Apply Fix & Verify',
    modelTier: 'primary',
    prompt: 'Apply the approved fix plan and run tests/build checks.\n\nRequest:\n{{request}}\n\nApproved Plan:\n{{prev_output}}',
    sandbox: { maxSteps: 14 },
    onFailure: 'retry',
    maxRetries: 2,
  },
];
