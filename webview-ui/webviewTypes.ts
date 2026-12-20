import type { CardContext } from './expressCards';
import type { LoadingGamePack } from './loadingGame';
import type { AppendHooks } from './sessionRestore';

export interface WebviewUiRefs {
  modelSelect: HTMLSelectElement;
  loadBtn: HTMLButtonElement;
  modeSelect: HTMLSelectElement;
  methodologySelect: HTMLSelectElement;
  chatLog: HTMLElement;
  livePhase: HTMLSpanElement;
  liveStatusText: HTMLSpanElement;
  expressProgressBar: HTMLDivElement;
  epbLabel: HTMLSpanElement;
  epbAttempt: HTMLSpanElement;
  epbFill: HTMLDivElement;
  micBtn: HTMLButtonElement;
  ttsBtn: HTMLButtonElement;
  ttsStopBtn: HTMLButtonElement;
  ttsSpeedSelect: HTMLSelectElement;
  sendBtn: HTMLButtonElement;
  promptInput: HTMLTextAreaElement;
  contextMeterBtn: HTMLButtonElement;
  meterFill: HTMLSpanElement;
  meterLabel: HTMLSpanElement;
  contextBreakdown: HTMLDivElement;
  compactNowBtn: HTMLButtonElement;
}

export interface HandlerCallbacks {
  refs: WebviewUiRefs;
  cardCtx: CardContext;
  appendHooks: AppendHooks;
  toolCardEls: Map<string, HTMLDetailsElement>;
  onModels: (models: any[], selectedId?: string) => void;
  onWorkspaceFiles: (files: string[]) => void;
  onPersonas: (personas: any[]) => void;
  onAttachments: (msg: any) => void;
  onChangedFiles: (files: any[], isExpress: boolean) => void;
  onSelection: (sel: any) => void;
  onShowEmptyState: () => void;
  onResetStreamState: () => void;
  onStreamToken: (delta: string) => void;
  onReasoningToken: (delta: string) => void;
  onAssistantTurnEnd: () => void;
  onGenerationStart: (phase?: string) => void;
  onGenerationEnd: () => void;
  onStartTimer: (phase?: string) => void;
  onStopTimer: () => void;
  isGenerating: () => boolean;
  onAutoResize: () => void;
  onForceScroll: () => void;
  onSeedPromptHistory?: (items: any[]) => void;
  onSetActivePlanActions: (el: HTMLElement | null) => void;
  onUiSettings?: (settings: Record<string, unknown> | undefined) => void;
  onLoadingGamePack?: (pack: LoadingGamePack | undefined, requestId?: number) => void;
}
