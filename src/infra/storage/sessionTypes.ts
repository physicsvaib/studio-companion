import { AgentMode, ChatMessage, MethodologyMode } from '../llm/types';
import { CompactionResult } from '../../engine/context/compactor';
import { DiffSummary } from '../../tools/tools';

export interface UiMessageRecord {
  type: 'user' | 'assistant' | 'error' | 'info' | 'think' | 'tool' | 'compacted';
  text?: string;
  callId?: string;
  toolName?: string;
  toolArgs?: string;
  toolResult?: string;
  diff?: DiffSummary;
  compactResult?: CompactionResult;
}

export interface PendingChangeRecord {
  filePath: string;
  existed: boolean;
  previousContent: string;
  added: number;
  removed: number;
  status: 'pending' | 'kept';
}

export interface ChatSession {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  mode: AgentMode;
  methodology?: MethodologyMode;
  selectedModelId: string;
  history: ChatMessage[];
  uiMessages: UiMessageRecord[];
  lastPromptTokens: number | null;
  pendingChanges?: PendingChangeRecord[];
  scratchPad?: Record<string, string>;
}

export function compactSessionForStorage(session: ChatSession): ChatSession {
  return {
    ...session,
    history: session.history.slice(-80).map((m) => Array.isArray(m.content)
      ? { ...m, content: m.content.map((p) => p.type === 'image_url' ? { type: 'text' as const, text: '[Image omitted from saved session]' } : p) }
      : typeof m.content === 'string' && m.content.length > 16000 ? { ...m, content: m.content.slice(0, 16000) + '\n...[trimmed]' } : m),
    uiMessages: session.uiMessages.slice(-120).map((u) => ({
      ...u,
      text: u.text && u.text.length > 6000 ? u.text.slice(0, 6000) + '\n...[trimmed]' : u.text,
      toolArgs: u.toolArgs && u.toolArgs.length > 2000 ? u.toolArgs.slice(0, 2000) + '...' : u.toolArgs,
      toolResult: u.toolResult && u.toolResult.length > 4000 ? u.toolResult.slice(0, 4000) + '\n...[trimmed]' : u.toolResult,
    })),
    pendingChanges: (session.pendingChanges || []).map((c) => c.status === 'kept' ? { ...c, previousContent: '' } : { ...c, previousContent: c.previousContent.slice(0, 65536) }),
  };
}

export function normalizeLoadedSession(parsed: Partial<ChatSession>): ChatSession | null {
  if (!parsed || typeof parsed.id !== 'string') return null;
  return {
    id: parsed.id,
    title: typeof parsed.title === 'string' && parsed.title ? parsed.title : 'Untitled Chat',
    createdAt: typeof parsed.createdAt === 'number' ? parsed.createdAt : Date.now(),
    updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
    mode: (parsed.mode as AgentMode) || 'manual',
    methodology: (parsed.methodology as MethodologyMode) || 'standard',
    selectedModelId: typeof parsed.selectedModelId === 'string' ? parsed.selectedModelId : '',
    history: Array.isArray(parsed.history) ? parsed.history : [],
    uiMessages: Array.isArray(parsed.uiMessages) ? parsed.uiMessages : [],
    lastPromptTokens: typeof parsed.lastPromptTokens === 'number' ? parsed.lastPromptTokens : null,
    pendingChanges: Array.isArray(parsed.pendingChanges) ? parsed.pendingChanges : [],
  };
}
