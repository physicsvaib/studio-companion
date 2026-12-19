import { ReasoningControlMode, ReasoningEffort } from '../../core/config/contextConfigTypes';
import { LMStudioClient } from '../../infra/llm/client';
import { AgentMode, ChatMessage, TokenUsage, ToolCall, ToolDefinition } from '../../infra/llm/types';
import { DiffSummary, FileSnapshot } from '../../tools/tools';

export interface EscalationAttempt {
  tool: string;
  args: string;
  error: string;
}

export interface EscalationInfo {
  taskTitle: string;
  error: string;
  attempts: number;
  failedAttempts?: EscalationAttempt[];
  guidanceResult?: string;
}

export interface AgentCallbacks {
  onStatus: (status: string) => void;
  onReasoning: (delta: string) => void;
  onToken: (delta: string) => void;
  onAssistantTurnEnd: (content: string) => void;
  onToolStart: (call: ToolCall, requiresApproval: boolean, previewDiff?: DiffSummary, guardrailReason?: string, isEscalation?: boolean) => void;
  onToolFinish: (callId: string, result: string, diff?: DiffSummary) => void;
  onToolOutput?: (callId: string, chunk: string) => void;
  onSnapshots: (snapshots: FileSnapshot[]) => Promise<void> | void;
  onUsage: (usage: TokenUsage) => void;
  onMaxStepsReached?: (maxSteps: number) => void;
  requestApproval: (call: ToolCall) => Promise<boolean>;
  requestEscalation?: (info: EscalationInfo) => Promise<{ action: 'retry' | 'skip' | 'stop'; guidance?: string }>;
  consumeSteeringMessages?: () => string[];
  registerSteerInterrupt?: (fn: (() => void) | undefined) => void;
  getCurrentMode?: () => AgentMode;
}

export interface AgentLoopOptions {
  temperatureOverride?: number;
  maxTokensOverride?: number;
  disableTools?: boolean;
  maxTokens?: number | null;
  autoCompactThreshold?: number;
  maxStepsOverride?: number;
  reasoningEffort?: ReasoningEffort;
  reasoningControl?: ReasoningControlMode;
}

export interface SteerStreamOptions {
  client: LMStudioClient;
  modelId: string;
  messages: ChatMessage[];
  history: ChatMessage[];
  activeTools: ToolDefinition[];
  signal: AbortSignal;
  toolOutputMaxChars: number;
  temperatureOverride?: number;
  maxTokensOverride?: number;
  reasoningEffort?: ReasoningEffort;
  reasoningControl?: ReasoningControlMode;
  onToken: (delta: string) => void;
  onReasoning: (delta: string) => void;
  onAssistantTurnEnd: (content: string) => void;
  registerSteerInterrupt?: (fn: (() => void) | undefined) => void;
  effectiveMaxCtx?: number;
  autoCompactThreshold?: number;
  onStatus?: (s: string) => void;
}

export function safeParseArgs(raw: string): Record<string, unknown> {
  return parseToolArgsWithError(raw).args;
}

export function parseToolArgsWithError(raw: string): { args: Record<string, unknown>; parseError?: string } {
  const trimmed = (raw || '').trim();
  if (!trimmed) return { args: {} };
  try {
    return { args: JSON.parse(trimmed) as Record<string, unknown> };
  } catch (err) {
    try {
      const repaired = trimmed.replace(/,\s*([}\]])/g, '$1');
      return { args: JSON.parse(repaired) as Record<string, unknown> };
    } catch {
      const msg = err instanceof Error ? err.message : String(err);
      return { args: {}, parseError: `Tool error: Invalid JSON arguments (${msg}). Pass valid JSON.` };
    }
  }
}
