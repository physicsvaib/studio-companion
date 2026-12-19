import * as vscode from 'vscode';
import { DEFAULT_STREAM_BATCH_INTERVAL_MS, resolveClampedInt } from '../../core/config/contextConfigTypes';
import { ToolCall } from '../../infra/llm/types';
import { runExpressWorkerLoop } from '../../engine/modes/express/express';
import { appendWorkLog } from '../../infra/storage/scratchpad';
import { createStreamBatcher } from '../../engine/loop/streamBatcher';
import { failLoudly } from '../../core/logging/logger';
import { finalizeExpressExecution, handlePushSelfChanges } from './expressCompletion';
import { ExpressHost } from './expressPlanRunner';

export { ExpressHost, startOrRefineExpressPlan } from './expressPlanRunner';
export { handlePushSelfChanges } from './expressCompletion';

export async function executeExpressPlan(host: ExpressHost): Promise<void> {
  if (!host.selectedModelId) return;
  host.awaitingExpressPlanConfirm = false;
  host.clearHistoryForExpress();
  host.emitContextUsage();

  const turnId = `express_${Date.now()}`;
  const ac = new AbortController();
  host.setAbortController(ac);
  const batcher = createStreamBatcher(host.post, resolveClampedInt(null, vscode.workspace.getConfiguration('studioCompanion').get<number>('streamBatchIntervalMs'), DEFAULT_STREAM_BATCH_INTERVAL_MS, 0, 250));
  host.post({ type: 'generationStart', turnId, phase: 'EXPRESS' });

  try {
    const summary = await runExpressWorkerLoop(
      host.client,
      host.diffProvider,
      host.selectedModelId,
      ac.signal,
      {
        onStatus: (status, phase) => host.post({ type: 'agentStatus', status, phase }),
        onClearContext: (reason) => {
          batcher.flush();
          host.clearHistoryForExpress();
          host.emitContextUsage();
          host.post({ type: 'info', message: `Context cleared · ${reason}` });
        },
        onProgress: (info) => host.post({ type: 'expressProgress', ...info }),
        onReasoning: (delta) => batcher.pushReasoning(delta),
        onToken: (delta) => batcher.pushToken(delta),
        onAssistantTurnEnd: () => { batcher.flush(); host.post({ type: 'assistantTurnEnd' }); },
        onToolStart: (call, requiresApproval, previewDiff, guardrailReason, isEscalation) => {
          batcher.flush();
          host.post({ type: 'toolStart', call, requiresApproval, previewDiff, guardrailReason, isEscalation });
          if (requiresApproval) {
            void host.notifyUser(
              isEscalation ? 'warn' : 'info',
              isEscalation
                ? `Studio Companion: ${guardrailReason || call.function.name} — Human approval required.`
                : `Studio Companion: Approve ${call.function.name} in chat to continue.`,
              'Open Chat',
              () => host.focusChatView()
            );
          }
        },
        onToolFinish: (callId, result, diff) => host.post({ type: 'toolFinish', callId, result, diff }),
        requestApproval: (call: ToolCall) => host.requestApproval(call),
        onSnapshots: async (snapshots) => { await host.recordSnapshots(turnId, snapshots); },
        requestEscalation: (info) => host.requestEscalation(info),
        consumeSteeringMessages: () => host.consumeSteeringMessages(),
        registerSteerInterrupt: host.registerSteerInterrupt,
      },
      host.currentMethodology,
      host.activeExpressPersona
    );
    await finalizeExpressExecution(host, summary, ac.signal);
  } catch (err) {
    if (!(err instanceof Error && err.name === 'AbortError')) {
      const msg = err instanceof Error ? err.message : String(err);
      void appendWorkLog({ phase: 'ERROR', action: 'Express execution failed', detail: `Error: ${msg.slice(0, 140)}` });
      failLoudly('Express', 'Express execution failed', err, { postToWebview: (m) => host.post(m) });
    }
  } finally {
    batcher.dispose();
    host.setAbortController(undefined);
    host.post({ type: 'generationEnd', turnId });
    host.emitContextUsage();
  }
}
