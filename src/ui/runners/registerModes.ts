import { ActivePersona } from '../../personas/personas';
import { defaultModeRegistry, ModeDispatchInput } from '../../engine/modes/modeRegistry';
import { AutoTaskLedger } from '../../engine/modes/auto/taskLedger';
import { ProbeLedger } from '../../engine/modes/probe/probeLedger';
import { ProviderContext, createExpressHost } from '../controllers/providerHosts';
import { runAutoTurn } from './autoHost';
import { startOrRefineExpressPlan } from './expressRunner';
import { runHarnessTurn } from './harnessHost';
import { runPipelineTurn } from './pipelineHost';
import { runProbeTurn } from './probeHost';

export interface UiModeInput extends ModeDispatchInput {
  ctx: ProviderContext;
  modelId: string;
  turnModelId: string;
  rawText: string;
  effectivePrompt: string;
  attachedContext: string;
  activePersona?: ActivePersona | null;
  continueNote: string;
}

let registered = false;

export function ensureBuiltinModesRegistered(): void {
  if (registered) return;
  registered = true;

  defaultModeRegistry.register({
    id: 'pipeline',
    phases: ['STAGE_INIT', 'STAGE_RUN', 'STAGE_VERIFY', 'STAGE_NEXT'],
    canHandle: (i) => i.mode.startsWith('pipeline:') && i.intent === 'task' && !i.skipExpressPlanner,
    run: async (raw) => {
      const i = raw as UiModeInput;
      await runPipelineTurn(i.ctx, i.turnModelId, i.mode.slice('pipeline:'.length), i.effectivePrompt, i.attachedContext);
    },
    canResume: (kind) => kind === 'pipeline',
    resume: async (raw) => {
      const i = raw as UiModeInput & { checkpoint: { pipelineId: string } };
      await runPipelineTurn(i.ctx, i.turnModelId, i.checkpoint.pipelineId, i.rawText);
    },
  });

  defaultModeRegistry.register({
    id: 'harness',
    phases: ['PM', 'ARCHITECT', 'DEV', 'TESTER', 'REVIEW'],
    canHandle: (i) => i.mode === 'harness' && i.intent === 'task' && !i.skipExpressPlanner,
    run: async (raw) => {
      const i = raw as UiModeInput;
      await runHarnessTurn(i.ctx, i.turnModelId, i.effectivePrompt, i.attachedContext);
    },
    canResume: (kind) => kind === 'harness',
    resume: async (raw) => {
      const i = raw as UiModeInput;
      await runHarnessTurn(i.ctx, i.turnModelId, i.rawText);
    },
  });

  defaultModeRegistry.register({
    id: 'express',
    phases: ['DISCOVER', 'PLAN', 'APPROVE', 'EXECUTE', 'VERIFY'],
    canHandle: (i) => i.mode === 'express' && i.intent === 'task' && !i.skipExpressPlanner,
    run: async (raw) => {
      const i = raw as UiModeInput;
      await startOrRefineExpressPlan(
        createExpressHost(i.ctx),
        i.modelId,
        i.turnModelId,
        i.rawText,
        i.effectivePrompt,
        i.attachedContext,
        i.activePersona ?? undefined
      );
    },
  });

  defaultModeRegistry.register({
    id: 'probe',
    phases: ['PREDICT', 'CHANGE', 'VERIFY', 'ADAPT'],
    canHandle: (i) => i.mode === 'probe' && i.intent === 'task' && !i.skipExpressPlanner && !i.continueRequested,
    run: async (raw) => {
      const i = raw as UiModeInput;
      return runProbeTurn(i.ctx, i.turnModelId, i.effectivePrompt, undefined, i.attachedContext);
    },
    canResume: (kind) => kind === 'probe',
    resume: async (raw) => {
      const i = raw as UiModeInput & { checkpoint: ProbeLedger };
      const goal = i.continueNote ? `${i.checkpoint.goal}\nNote: ${i.continueNote}` : i.checkpoint.goal;
      return runProbeTurn(i.ctx, i.turnModelId, goal, i.checkpoint);
    },
  });

  defaultModeRegistry.register({
    id: 'auto',
    phases: ['INDEX', 'PLAN', 'STEP', 'VERIFY', 'FIX'],
    canHandle: (i) => i.mode === 'auto' && i.intent === 'task' && !i.skipExpressPlanner && !i.continueRequested,
    run: async (raw) => {
      const i = raw as UiModeInput;
      return runAutoTurn(i.ctx, i.turnModelId, i.effectivePrompt, undefined, i.attachedContext);
    },
    canResume: (kind) => kind === 'auto',
    resume: async (raw) => {
      const i = raw as UiModeInput & { checkpoint: AutoTaskLedger };
      const goal = i.continueNote ? `${i.checkpoint.goal}\nNote: ${i.continueNote}` : i.checkpoint.goal;
      return runAutoTurn(i.ctx, i.turnModelId, goal, i.checkpoint);
    },
  });

  defaultModeRegistry.register({
    id: 'readonly',
    phases: ['INSPECT', 'GROUND', 'ANSWER'],
    canHandle: (i) => i.mode === 'readonly',
    run: async () => false,
  });

  defaultModeRegistry.register({
    id: 'manual',
    phases: ['GROUND', 'ACT', 'VERIFY', 'RESPOND'],
    canHandle: (i) => i.mode === 'manual',
    run: async () => false,
  });
}
