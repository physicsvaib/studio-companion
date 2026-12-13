import { EscalationInfo } from '../../loop/loopHelpers';
import { MethodologyMode, ToolCall } from '../../../infra/llm/types';
import { HandoffTask } from '../../../infra/storage/scratchpad';
import { DiffSummary, FileSnapshot } from '../../../tools/tools';

export interface ExpressPlanOutcome {
  canProceed: boolean;
  blockerReason?: string;
  userOutcome: string;
  methodology: MethodologyMode;
  assumptions: string[];
  tasks: HandoffTask[];
}

export interface ExpressCallbacks {
  onStatus: (status: string, phase?: string) => void;
  onClearContext: (reason: string) => void;
  onProgress: (info: { taskIndex: number; totalTasks: number; title: string; attempt: number }) => void;
  onReasoning: (delta: string) => void;
  onToken: (delta: string) => void;
  onAssistantTurnEnd: (content: string) => void;
  onToolStart: (
    call: ToolCall,
    requiresApproval: boolean,
    previewDiff?: DiffSummary,
    guardrailReason?: string,
    isEscalation?: boolean
  ) => void;
  onToolFinish: (callId: string, result: string, diff?: DiffSummary) => void;
  onSnapshots: (snapshots: FileSnapshot[]) => void;
  requestApproval: (call: ToolCall) => Promise<boolean>;
  requestEscalation: (info: EscalationInfo) => Promise<{ action: 'retry' | 'skip' | 'stop'; guidance?: string }>;
  consumeSteeringMessages?: () => string[];
  registerSteerInterrupt?: (fn: (() => void) | undefined) => void;
}

export function parsePlannerJson(raw: string): {
  can_proceed: boolean;
  blocker_reason: string;
  user_outcome: string;
  assumptions: string[];
  goal_md: string;
  user_given_context_md: string;
  tasks: string[];
  extracted_entities_md: string;
  relations_md: string;
} {
  const withoutThink = raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  const cleaned = withoutThink.replace(/^```(?:json)?\s*/i, '').replace(/```$/i, '').trim();
  const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
  const candidate = jsonMatch ? jsonMatch[0] : cleaned;

  try {
    const obj = JSON.parse(candidate) as Record<string, unknown>;
    const tasks = Array.isArray(obj.tasks) ? obj.tasks.map(String).filter(Boolean) : [];
    const assumptions = Array.isArray(obj.assumptions)
      ? obj.assumptions.map(String).map((s) => s.trim()).filter(Boolean)
      : [];
    return {
      can_proceed: obj.can_proceed !== false,
      blocker_reason: String(obj.blocker_reason || ''),
      user_outcome: String(obj.user_outcome || 'Complete the requested modular implementation.'),
      assumptions,
      goal_md: String(obj.goal_md || '# Goal\nComplete the requested task.'),
      user_given_context_md: String(obj.user_given_context_md || '# User Preferences\nNone specified.'),
      tasks: tasks.length > 0 ? tasks : ['Implement the requested change and verify diagnostics.'],
      extracted_entities_md: String(obj.extracted_entities_md || '# Extracted Entities\n'),
      relations_md: String(obj.relations_md || '# Module Relations\n'),
    };
  } catch {
    return {
      can_proceed: true,
      blocker_reason: '',
      user_outcome: 'Complete the requested task in modular steps.',
      assumptions: [],
      goal_md: '# Goal\nComplete the requested task.',
      user_given_context_md: '# User Preferences\nNone specified.',
      tasks: ['Inspect relevant files and implement the requested change.'],
      extracted_entities_md: '# Extracted Entities\n',
      relations_md: '# Module Relations\n',
    };
  }
}
