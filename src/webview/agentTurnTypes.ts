import { LMStudioClient } from '../lmstudio/client';
import { ChatMessage, MethodologyMode, ToolCall } from '../lmstudio/types';
import { DiffContentProvider } from '../agent/diffProvider';
import { UiMessageRecord } from '../agent/sessions';
import { FileSnapshot } from '../agent/tools';

export interface AgentTurnHost {
  client: LMStudioClient;
  diffProvider: DiffContentProvider;
  uiMessages: UiMessageRecord[];
  history: ChatMessage[];
  lastPromptTokens: number | null;
  currentMethodology: MethodologyMode;
  recordSnapshots(turnId: string, snapshots: FileSnapshot[]): Promise<void>;
  requestApproval(call: ToolCall): Promise<boolean>;
  requestEscalation(info: {
    taskTitle: string;
    error: string;
    attempts: number;
  }): Promise<{ action: 'retry' | 'skip' | 'stop'; guidance?: string }>;
  consumeSteeringMessages(): string[];
  emitContextUsage(tokensPerSec?: number): void;
  post(msg: unknown): void;
  notifyUser(level: 'info' | 'warn', message: string, actionLabel?: string, onAction?: () => void): Promise<void>;
  focusChatView(): void;
  onCompactNeeded(): Promise<void>;
  maxTokens: number | null;
  autoCompactThreshold: number;
}
