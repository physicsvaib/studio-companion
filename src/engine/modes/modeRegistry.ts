import { AgentMode } from '../../infra/llm/types';

export interface ModeDispatchInput {
  mode: AgentMode;
  skipExpressPlanner: boolean;
}

export interface ModeRunnerEntry<TInput extends ModeDispatchInput = ModeDispatchInput> {
  id: string;
  canHandle: (input: TInput) => boolean;
  run: (input: TInput) => Promise<void>;
}

export class ModeRegistry<TInput extends ModeDispatchInput = ModeDispatchInput> {
  private readonly runners: Array<ModeRunnerEntry<TInput>> = [];

  register(runner: ModeRunnerEntry<TInput>): void {
    const idx = this.runners.findIndex((r) => r.id === runner.id);
    if (idx >= 0) this.runners[idx] = runner;
    else this.runners.push(runner);
  }

  resolve(input: TInput): ModeRunnerEntry<TInput> | undefined {
    return this.runners.find((r) => r.canHandle(input));
  }

  listIds(): string[] {
    return this.runners.map((r) => r.id);
  }
}

export const defaultModeRegistry = new ModeRegistry();
