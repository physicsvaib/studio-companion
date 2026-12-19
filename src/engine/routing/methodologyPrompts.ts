import { MethodologyMode } from '../../infra/llm/types';

export function getMethodologyLabel(methodology: MethodologyMode): string {
  switch (methodology) {
    case 'tdd': return 'TDD';
    case 'bdd': return 'BDD';
    case 'ddd': return 'DDD';
    case 'hdd': return 'HDD';
    default: return 'Standard';
  }
}

export function getMethodologyPromptNote(methodology: MethodologyMode): string {
  switch (methodology) {
    case 'tdd':
      return [
        'METHODOLOGY: TDD (Test-Driven Development).',
        '- Follow Red -> Green -> Refactor strictly.',
        '- Write or update failing unit/edge-case tests FIRST before writing implementation code.',
        '- Run the project test command via run_command after edits to verify tests fail first (Red) and then pass (Green).',
        '- Keep changes small and aligned with the user-selected test cases.',
      ].join('\n');
    case 'bdd':
      return [
        'METHODOLOGY: BDD (Behavior-Driven Development).',
        '- Work from concrete Given / When / Then user scenarios.',
        '- Write or update behavior/integration specs first, then implement the feature to satisfy each scenario.',
        '- Run the project test/spec command via run_command after edits to verify all scenarios pass.',
      ].join('\n');
    case 'ddd':
      return [
        'METHODOLOGY: DDD (Domain-Driven Design).',
        '- Honor the Ubiquitous Language, Bounded Contexts, Entities, Value Objects, and Aggregates.',
        '- Keep pure domain logic separate from framework/UI/infrastructure adapters.',
        '- Clarify business invariants with the user rather than guessing domain rules.',
      ].join('\n');
    case 'hdd':
      return [
        'METHODOLOGY: HDD (Human-Driven Development).',
        '- Treat the human as the primary driver and architect.',
        '- Propose small, clear increments, explain trade-offs and doubts, and ask for human confirmation before making broad architectural leaps.',
      ].join('\n');
    default:
      return '';
  }
}
