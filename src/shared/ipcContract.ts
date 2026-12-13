import { AgentMode, MethodologyMode } from '../infra/llm/types';
import { EscalationInfo } from '../engine/loop/loopHelpers';

export type HostToWebviewMessage =
  | { type: 'initMode'; mode: AgentMode; methodology: MethodologyMode }
  | { type: 'agentStatus'; status: string; phase?: string }
  | { type: 'generationStart'; turnId: string; phase?: string }
  | { type: 'generationEnd'; turnId: string }
  | { type: 'streamToken'; delta: string }
  | { type: 'streamReasoning'; delta: string }
  | { type: 'assistantTurnEnd' }
  | { type: 'info'; message: string }
  | { type: 'error'; message: string }
  | ({ type: 'expressEscalation' } & EscalationInfo)
  | { type: 'uiSettings'; settings: Record<string, unknown> }
  | { type: 'themeChanged'; theme: string; fontFamily?: string; overrides?: Record<string, string> }
  | { type: 'micState'; state: 'idle' | 'recording' | 'transcribing' }
  | { type: string; [key: string]: unknown };

export type WebviewToHostMessage =
  | { type: 'ready' }
  | { type: 'sendMessage'; text?: string; mode?: AgentMode; methodology?: MethodologyMode; attachment?: unknown }
  | { type: 'stopGeneration' }
  | { type: 'updateSetting'; key: string; value: unknown }
  | { type: 'escalationResponse'; action: 'retry' | 'skip' | 'stop'; guidance?: string }
  | { type: 'approvalResponse'; callId: string; approved: boolean; alwaysAllow?: boolean; command?: string }
  | { type: 'toggleMic' }
  | { type: 'clearChat' }
  | { type: string; [key: string]: unknown };
