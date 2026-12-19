import { LMStudioClient } from '../../infra/llm/client';
import { ChatMessage, InteractiveDoubt, MethodologyMode, getMessageTextContent } from '../../infra/llm/types';
import { getMethodologyLabel, runMethodologyDiscovery, saveDiscoveryToScratchpad } from '../../engine/routing/methodology';

export { ensureProjectGuidance, exportChatTranscript } from '../workspace/projectSetup';
export { resolveTargetFolderIfNeeded } from '../workspace/targetFolderPicker';

export function buildRecentChatDigest(history: ChatMessage[], maxChars = 1200): string {
  const recent = history
    .filter((m) => m.role === 'user' || m.role === 'assistant')
    .slice(-4)
    .map((m) => {
      const txt = getMessageTextContent(m.content).replace(/\s+/g, ' ').trim();
      return txt ? `${m.role === 'user' ? 'User' : 'Assistant'}: ${txt.slice(0, 320)}` : '';
    })
    .filter(Boolean);
  if (recent.length === 0) return '';
  return `Recent Conversation Context:\n${recent.join('\n').slice(0, maxChars)}`;
}

export async function runMethodologyDiscoveryStep(opts: {
  client: LMStudioClient;
  modelId: string;
  methodology: MethodologyMode;
  userPrompt: string;
  attachedContext: string;
  signal: AbortSignal;
  post: (msg: unknown) => void;
  notifyUser: (level: 'info' | 'warn', message: string, actionLabel?: string, onAction?: () => void) => Promise<void>;
  focusChatView: () => void;
  awaitDoubtAnswer: (signal: AbortSignal) => Promise<{ skipped: boolean; selected: string[]; otherText: string }>;
}): Promise<string> {
  if (opts.methodology === 'standard') return '';
  const doubt: InteractiveDoubt | null = await runMethodologyDiscovery(
    opts.client, opts.modelId, opts.methodology, opts.userPrompt, opts.attachedContext,
    opts.signal, (s, phase) => opts.post({ type: 'agentStatus', status: s, phase })
  );
  if (!doubt) return '';

  const label = getMethodologyLabel(opts.methodology);
  opts.post({ type: 'methodologyDoubt', methodology: opts.methodology, label, doubt });
  void opts.notifyUser('info', `Studio Companion (${label}): Please confirm test/design cases in chat before continuing.`, 'Open Chat', opts.focusChatView);

  const answer = await opts.awaitDoubtAnswer(opts.signal);
  return saveDiscoveryToScratchpad(opts.methodology, doubt, answer);
}
