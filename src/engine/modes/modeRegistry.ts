import { AgentMode } from '../../infra/llm/types';

export interface ModeDispatchInput {
  mode: AgentMode;
  intent?: string;
  skipExpressPlanner: boolean;
  continueRequested?: boolean;
  [key: string]: unknown;
}

export interface ModeRunnerEntry<TInput extends ModeDispatchInput = ModeDispatchInput> {
  id: string;
  phases?: string[];
  canHandle: (input: TInput) => boolean;
  run: (input: TInput) => Promise<boolean | void>;
  canResume?: (checkpointKind: string) => boolean;
  resume?: (input: TInput & { checkpoint: unknown }) => Promise<boolean | void>;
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

  async dispatch(input: TInput): Promise<boolean> {
    for (const r of this.runners) {
      if (!r.canHandle(input)) continue;
      const res = await r.run(input);
      if (res !== false) return true;
    }
    return false;
  }

  async dispatchResume(checkpointKind: string, input: TInput & { checkpoint: unknown }): Promise<boolean> {
    for (const r of this.runners) {
      if (!r.canResume?.(checkpointKind) || !r.resume) continue;
      const res = await r.resume(input);
      if (res !== false) return true;
    }
    return false;
  }

  listIds(): string[] {
    return this.runners.map((r) => r.id);
  }

  describeModes(): Array<{ id: string; phases: string[] }> {
    return this.runners.map((r) => ({ id: r.id, phases: r.phases ?? [] }));
  }
}

export const defaultModeRegistry = new ModeRegistry<ModeDispatchInput>();
