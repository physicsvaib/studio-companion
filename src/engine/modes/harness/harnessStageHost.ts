import { LMStudioClient } from '../../../infra/llm/client';
import { ToolCall } from '../../../infra/llm/types';
import { DiffContentProvider } from '../../../tools/diffProvider';
import { FileSnapshot } from '../../../tools/tools';
import { AgentCallbacks } from '../../loop/loop';
import { logInfo } from '../../../core/logging/logger';
import { StreamBatcher } from '../../loop/streamBatcher';

export interface HarnessHost {
  client: LMStudioClient;
  diffProvider: DiffContentProvider;
  modelId: string;
  signal: AbortSignal;
  post: (msg: unknown) => void;
  onSnapshots?: (snapshots: FileSnapshot[]) => Promise<void> | void;
  requestApproval: (call: ToolCall) => Promise<boolean>;
  requestGateApproval: (title: string, question: string, preview: string) => Promise<{ approved: boolean; feedback: string; skipped?: boolean }>;
  requestSegmentEscalation?: (title: string, question: string, options: string[]) => Promise<{ action: 'retry' | 'skip' | 'stop'; guidance: string }>;
}

export function emitHarnessStage(host: HarnessHost, idx: number, title: string, detail: string, attempt = 1) {
  logInfo('Harness', `stage="${title}" detail="${detail}" attempt=${attempt}`);
  host.post({ type: 'expressProgress', taskIndex: idx, totalTasks: 6, title, attempt });
  host.post({ type: 'agentStatus', status: `${title} — ${detail}`, phase: 'HARNESS' });
  host.post({ type: 'info', message: `**${title}**: ${detail}` });
}

export function createHarnessCallbacks(
  host: HarnessHost,
  phaseLabel: string,
  batcher: StreamBatcher,
  onText: (t: string) => void,
  onSegSnapshots?: (snaps: FileSnapshot[]) => void
): AgentCallbacks {
  return {
    onStatus: (s) => host.post({ type: 'agentStatus', status: `[${phaseLabel}] ${s}`, phase: 'HARNESS' }),
    onReasoning: (d) => batcher.pushReasoning(d),
    onToken: (d) => batcher.pushToken(d),
    onAssistantTurnEnd: (c) => { batcher.flush(); if (c.trim()) onText(c.trim()); host.post({ type: 'assistantTurnEnd' }); },
    onToolStart: (c, req, diff, reason, esc) => {
      batcher.flush();
      host.post({ type: 'agentStatus', status: `[${phaseLabel}] Calling ${c.function.name}...`, phase: 'HARNESS' });
      host.post({ type: 'toolStart', call: c, requiresApproval: req, previewDiff: diff, guardrailReason: reason, isEscalation: esc });
    },
    onToolOutput: (id, chunk) => batcher.pushToolOutput(id, chunk),
    onToolFinish: (id, res, diff) => { batcher.flush(); host.post({ type: 'toolFinish', callId: id, result: res, diff }); },
    onSnapshots: (snaps) => { onSegSnapshots?.(snaps); return host.onSnapshots?.(snaps); },
    onUsage: () => {},
    onMaxStepsReached: (limit) => { batcher.flush(); host.post({ type: 'info', message: `⚠️ [${phaseLabel}] Hit maxAgentSteps (${limit}). Say **continue** to resume from this checkpoint.` }); },
    requestApproval: host.requestApproval,
  };
}
