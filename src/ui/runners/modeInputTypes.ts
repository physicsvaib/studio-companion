import { ActivePersona } from '../../personas/personas';
import { ModeDispatchInput } from '../../engine/modes/modeRegistry';
import { ProviderContext } from '../controllers/providerHosts';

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
