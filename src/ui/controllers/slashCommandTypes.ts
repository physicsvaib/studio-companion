import { FileSnapshot } from '../../tools/fileSnapshots';
import { LMStudioClient } from '../../infra/llm/client';
import { AgentMode } from '../../infra/llm/types';

export interface SlashCommandHost {
  selectedModelId: string;
  stickyPersonaId: string | null;
  setMode(mode: AgentMode): void;
  getTouchedFiles(): string[];
  clearTouchedFiles(): void;
  clearAttachments(): void;
  resetActiveSessionView(): void;
  emitAttachments(): void;
  emitContextUsage(): void;
  runCompaction(focus: string): Promise<void>;
  runProjectRead(): Promise<void>;
  runProjectIndex(): Promise<void>;
  exportChatMarkdown(): Promise<void>;
  persistCurrentSession(): Promise<void>;
  post(message: unknown): void;
  getLlmClient?(): LMStudioClient;
  getActiveFilePath?(): string | undefined;
  getQualityConfig?(): { checks: string[]; mode: 'combined' | 'individual' };
  recordSnapshots?(turnId: string, snapshots: FileSnapshot[]): Promise<void>;
  notifyInfo(message: string): void;
}

export type BuiltinSlashHandler = (host: SlashCommandHost, arg: string) => Promise<void>;
