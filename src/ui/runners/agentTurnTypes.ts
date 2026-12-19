import { EscalationInfo } from '../../engine/loop/loopHelpers';
import { LMStudioClient } from '../../infra/llm/client';
import { AgentMode, ChatMessage, MethodologyMode, ToolCall } from '../../infra/llm/types';
import { DiffContentProvider } from '../../tools/diffProvider';
import { UiMessageRecord } from '../../infra/storage/sessions';
import { FileSnapshot } from '../../tools/tools';

export interface AgentTurnHost {
  client: LMStudioClient;
  diffProvider: DiffContentProvider;
  uiMessages: UiMessageRecord[];
  history: ChatMessage[];
  lastPromptTokens: number | null;
  currentMethodology: MethodologyMode;
  recordSnapshots(turnId: string, snapshots: FileSnapshot[]): Promise<void>;
  requestApproval(call: ToolCall): Promise<boolean>;
  requestEscalation(info: EscalationInfo): Promise<{ action: 'retry' | 'skip' | 'stop'; guidance?: string }>;
  consumeSteeringMessages(): string[];
  registerSteerInterrupt?: (fn: (() => void) | undefined) => void;
  getCurrentMode?: () => AgentMode;
  emitContextUsage(tokensPerSec?: number): void;
  post(msg: unknown): void;
  notifyUser(level: 'info' | 'warn', message: string, actionLabel?: string, onAction?: () => void): Promise<void>;
  focusChatView(): void;
  onCompactNeeded(): Promise<void>;
  maxTokens: number | null;
  autoCompactThreshold: number;
}
