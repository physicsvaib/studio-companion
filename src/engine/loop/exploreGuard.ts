import { AgentMode } from '../../infra/llm/types';
import { ReasoningEffort } from '../../core/config/contextConfigTypes';
import { logInfo, logWarn } from '../../core/logging/logger';

const READ_ONLY_EXPLORE_TOOLS = new Set([
  'list_files', 'read_file', 'search_text', 'get_symbols', 'get_diagnostics', 'git_status', 'git_log', 'git_diff',
]);

const GATED_EXPLORE_TOOLS = new Set(['list_files', 'read_file', 'search_text', 'get_symbols']);

export class ExploreGuard {
  public consecutiveReadSteps = 0;
  public totalReadCallsInPhase = 0;
  public stepsWithoutMutation = 0;
  public mutationsCount = 0;
  public readToolsLocked = false;
  private nudgeIssued = false;

  public shouldIncludeTool(name: string): boolean {
    return !(this.readToolsLocked && GATED_EXPLORE_TOOLS.has(name));
  }

  public recordStep(
    calledTools: string[], hadMutation: boolean, mode: AgentMode
  ): { lockReadTools: boolean; nudgeMessage?: string } {
    if (mode === 'readonly' || calledTools.length === 0) return { lockReadTools: false };
    if (hadMutation) {
      this.consecutiveReadSteps = 0;
      this.totalReadCallsInPhase = 0;
      this.stepsWithoutMutation = 0;
      this.readToolsLocked = false;
      this.nudgeIssued = false;
      this.mutationsCount++;
      return { lockReadTools: false };
    }
    this.consecutiveReadSteps++;
    this.stepsWithoutMutation++;
    const readCount = calledTools.filter((n) => READ_ONLY_EXPLORE_TOOLS.has(n)).length;
    this.totalReadCallsInPhase += readCount;
    if (this.consecutiveReadSteps >= 4 || this.totalReadCallsInPhase >= 8) {
      logWarn('ExploreGuard', `Locking read tools (consecutiveReads=${this.consecutiveReadSteps}, totalReads=${this.totalReadCallsInPhase})`);
      this.readToolsLocked = true;
      return {
        lockReadTools: true,
        nudgeMessage:
          '[EXECUTION GATE]: Exploration budget reached without writing code. Read-only tools are temporarily paused for this step. Immediately call create_file, edit_file, replace_lines, or run_terminal to make progress.',
      };
    }
    if ((this.consecutiveReadSteps >= 3 || this.totalReadCallsInPhase >= 6) && !this.nudgeIssued) {
      this.nudgeIssued = true;
      return {
        lockReadTools: false,
        nudgeMessage:
          '[EXECUTION GATE]: You already have enough context. Stop listing or reading files and immediately implement changes using create_file, edit_file, or replace_lines.',
      };
    }
    return { lockReadTools: this.readToolsLocked };
  }

  public shouldAutoExtend(mode: AgentMode, step: number, stepBudget: number, hardCeiling: number): boolean {
    return mode === 'auto' && step === stepBudget - 1 && stepBudget < hardCeiling && this.mutationsCount > 0 && this.stepsWithoutMutation < 4;
  }

  public shouldStopStagnating(mode: AgentMode): boolean {
    return mode === 'auto' && this.stepsWithoutMutation >= 6;
  }
}

export function resolveStepReasoningEffort(
  base: ReasoningEffort | undefined, step: number, hadToolError: boolean
): ReasoningEffort | undefined {
  if (!base || base === 'none' || step === 0) return base;
  if (hadToolError) return base === 'high' ? 'medium' : base;
  return 'low';
}

export function formatLoopStatus(
  mode: AgentMode, disableTools: boolean, step: number, stepBudget: number, lastPhase: string
): string {
  if (disableTools) return 'Answering...';
  logInfo('Loop', `step=${step + 1}/${stepBudget} mode=${mode} phase="${lastPhase}"`);
  if (mode === 'auto') return lastPhase ? `Working · ${lastPhase}` : 'Working · Thinking...';
  return `Step ${step + 1}/${stepBudget} · Thinking...`;
}
