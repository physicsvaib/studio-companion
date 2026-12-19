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

export interface PipelineStateTransition {
  onSuccess?: string;
  onFailure?: string;
  maxVisits?: number;
}

export interface PipelineStage {
  id: string;
  state?: string;
  name: string;
  persona?: string;
  modelTier?: 'primary' | 'fast';
  prompt: string;
  sandbox?: StageSandboxPolicy;
  gate?: 'none' | 'approval';
  onFailure?: 'stop' | 'retry' | 'loop_prev';
  maxRetries?: number;
}

export interface PipelineInfo {
  id: string;
  name: string;
  description: string;
  phases: string[];
  stageCount: number;
  filePath: string;
}
