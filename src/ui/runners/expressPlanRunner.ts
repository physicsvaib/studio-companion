import { EscalationInfo } from '../../engine/loop/loopHelpers';
import { LMStudioClient } from '../../infra/llm/client';
import { MethodologyMode, ToolCall } from '../../infra/llm/types';
import { DiffContentProvider } from '../../tools/diffProvider';
import { ActivePersona } from '../../personas/personas';
import { refineExpressPlan, runExpressPlanner } from '../../engine/modes/express/express';
import { getMethodologyLabel } from '../../engine/routing/methodology';
import { FileSnapshot } from '../../tools/tools';

export interface ExpressHost {
  client: LMStudioClient;
  diffProvider: DiffContentProvider;
  selectedModelId: string;
  currentMethodology: MethodologyMode;
  awaitingExpressPlanConfirm: boolean;
  activeExpressPersona: ActivePersona | null;
  getActiveContextLength(): number;
  clearHistoryForExpress(): void;
  setAbortController(ac: AbortController | undefined): void;
  getTouchedFiles(): string[];
  recordSnapshots(turnId: string, snapshots: FileSnapshot[]): Promise<void>;
  requestApproval(call: ToolCall): Promise<boolean>;
  requestEscalation(info: EscalationInfo): Promise<{ action: 'retry' | 'skip' | 'stop'; guidance?: string }>;
  consumeSteeringMessages(): string[];
  runInteractiveDiscoveryIfNeeded(
    modelId: string,
    text: string,
    attachedContext: string,
    signal: AbortSignal
  ): Promise<string>;
  emitContextUsage(): void;
  post(message: unknown): void;
  notifyUser(level: 'info' | 'warn', message: string, actionLabel?: string, onAction?: () => void): Promise<void>;
  focusChatView(): void;
}

export async function startOrRefineExpressPlan(
  host: ExpressHost,
  modelId: string,
  turnModelId: string,
  rawText: string,
  effectivePrompt: string,
  attachedContext: string,
  activePersona: ActivePersona | null
): Promise<void> {
  const ac = new AbortController();
  host.setAbortController(ac);
  const turnId = `plan_${Date.now()}`;
  host.activeExpressPersona = activePersona;
  host.post({ type: 'generationStart', turnId, phase: 'PLANNING' });

  try {
    const discoveryContext = host.awaitingExpressPlanConfirm
      ? ''
      : await host.runInteractiveDiscoveryIfNeeded(modelId, rawText, attachedContext, ac.signal);

    const outcome = host.awaitingExpressPlanConfirm
      ? await refineExpressPlan(
          host.client, modelId, rawText, ac.signal,
          (s, phase) => host.post({ type: 'agentStatus', status: s, phase }),
          host.currentMethodology
        )
      : await runExpressPlanner(
          host.client, turnModelId, host.getActiveContextLength(), effectivePrompt,
          attachedContext, ac.signal,
          (s, phase) => host.post({ type: 'agentStatus', status: s, phase }),
          host.currentMethodology, discoveryContext, activePersona
        );

    host.clearHistoryForExpress();
    host.emitContextUsage();

    if (!outcome.canProceed) {
      host.awaitingExpressPlanConfirm = false;
      host.post({ type: 'error', message: outcome.blockerReason || 'Task too large for context.' });
      void host.notifyUser('warn', 'Studio Companion: Task exceeds context budget—please split it manually.', 'Open Chat', () => host.focusChatView());
    } else {
      host.awaitingExpressPlanConfirm = true;
      host.post({
        type: 'expressPlanReady',
        userOutcome: outcome.userOutcome,
        methodology: outcome.methodology,
        methodologyLabel: getMethodologyLabel(outcome.methodology),
        assumptions: outcome.assumptions,
        tasks: outcome.tasks,
      });
      void host.notifyUser('info', `Studio Companion: Express plan ready (${outcome.tasks.length} steps).`, 'Review Plan', () => host.focusChatView());
    }
  } catch (err) {
    if (!(err instanceof Error && err.name === 'AbortError')) {
      host.post({ type: 'error', message: err instanceof Error ? err.message : String(err) });
    }
  } finally {
    host.setAbortController(undefined);
    host.post({ type: 'generationEnd', turnId });
  }
}
