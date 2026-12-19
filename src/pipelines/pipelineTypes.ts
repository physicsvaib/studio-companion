import { PipelineStage, PipelineStateTransition } from './pipelineInterfaces';
import { REVIEW_FIX_STAGES, SECURITY_AUDIT_STAGES, TDD_STRICT_STAGES } from './starterStagePresets';

export * from './pipelineInterfaces';

export interface PipelineStateMachine {
  initialState: string;
  states: string[];
  transitions?: Record<string, PipelineStateTransition>;
}

export interface PipelineDefinition {
  id: string;
  name: string;
  description: string;
  stateMachine?: PipelineStateMachine;
  stages: PipelineStage[];
}

export const STARTER_PIPELINES: Record<string, PipelineDefinition> = {
  'tdd-strict.json': {
    id: 'tdd-strict',
    name: 'TDD Strict',
    description: 'Write failing tests in a test-only sandbox first, then implement in src/ until tests pass.',
    stateMachine: {
      initialState: 'RED_TESTS',
      states: ['RED_TESTS', 'GREEN_IMPLEMENT', 'DONE'],
      transitions: { RED_TESTS: { onSuccess: 'GREEN_IMPLEMENT' }, GREEN_IMPLEMENT: { onSuccess: 'DONE', onFailure: 'RED_TESTS', maxVisits: 3 } },
    },
    stages: TDD_STRICT_STAGES,
  },
  'security-audit.json': {
    id: 'security-audit',
    name: 'Security Audit',
    description: 'Read-only security review with terminal disabled and strict file-read scope.',
    stateMachine: { initialState: 'AUDIT', states: ['AUDIT', 'DONE'], transitions: { AUDIT: { onSuccess: 'DONE' } } },
    stages: SECURITY_AUDIT_STAGES,
  },
  'review-and-fix.json': {
    id: 'review-and-fix',
    name: 'Review & Fix (Gated)',
    description: 'Read-only review stage -> human approval gate -> targeted fix & test verification.',
    stateMachine: {
      initialState: 'REVIEW',
      states: ['REVIEW', 'APPLY_FIX', 'DONE'],
      transitions: { REVIEW: { onSuccess: 'APPLY_FIX' }, APPLY_FIX: { onSuccess: 'DONE', onFailure: 'APPLY_FIX', maxVisits: 3 } },
    },
    stages: REVIEW_FIX_STAGES,
  },
};
