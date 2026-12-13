export interface StageSandboxPolicy {
  readOnly?: boolean;
  tools?: string[];
  blockedTools?: string[];
  readablePaths?: string[];
  writablePaths?: string[];
  terminalAllowlist?: string[];
  allowTerminal?: boolean;
  maxSteps?: number;
}

export interface PipelineStage {
  id: string;
  name: string;
  persona?: string;
  modelTier?: 'primary' | 'fast';
  prompt: string;
  sandbox?: StageSandboxPolicy;
  gate?: 'none' | 'approval';
  onFailure?: 'stop' | 'retry' | 'loop_prev';
  maxRetries?: number;
}

export interface PipelineDefinition {
  id: string;
  name: string;
  description: string;
  stages: PipelineStage[];
}

export interface PipelineInfo {
  id: string;
  name: string;
  description: string;
  stageCount: number;
  filePath: string;
}

export const STARTER_PIPELINES: Record<string, PipelineDefinition> = {
  'tdd-strict.json': {
    id: 'tdd-strict',
    name: 'TDD Strict',
    description: 'Write failing tests in a test-only sandbox first, then implement in src/ until tests pass.',
    stages: [
      {
        id: 'write-tests',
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
        name: 'Implement & Pass Tests',
        modelTier: 'primary',
        prompt: 'Implement the code to satisfy the failing tests and run tests to verify.\n\nRequest:\n{{request}}\n\nTest Stage Notes:\n{{prev_output}}',
        sandbox: {
          writablePaths: ['src/**', 'lib/**', 'app/**'],
          maxSteps: 16,
        },
        onFailure: 'loop_prev',
        maxRetries: 2,
      },
    ],
  },
  'security-audit.json': {
    id: 'security-audit',
    name: 'Security Audit',
    description: 'Read-only security review with terminal disabled and strict file-read scope.',
    stages: [
      {
        id: 'audit',
        name: 'Read-Only Security Audit',
        modelTier: 'primary',
        prompt: 'Perform a thorough read-only security audit for:\n\n{{request}}\n\nList concrete vulnerabilities, file paths, line ranges, and remediations.',
        sandbox: {
          readOnly: true,
          allowTerminal: false,
          maxSteps: 10,
        },
        gate: 'none',
        onFailure: 'stop',
      },
    ],
  },
  'review-and-fix.json': {
    id: 'review-and-fix',
    name: 'Review & Fix (Gated)',
    description: 'Read-only review stage -> human approval gate -> targeted fix & test verification.',
    stages: [
      {
        id: 'review',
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
        name: 'Apply Fix & Verify',
        modelTier: 'primary',
        prompt: 'Apply the approved fix plan and run tests/build checks.\n\nRequest:\n{{request}}\n\nApproved Plan:\n{{prev_output}}',
        sandbox: { maxSteps: 14 },
        onFailure: 'retry',
        maxRetries: 2,
      },
    ],
  },
};
