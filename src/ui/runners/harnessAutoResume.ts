import { abortableDelay, computeBackoffMs, isConnectionRefusedError, isRecoverableConnectionError } from '../../infra/llm/clientNetwork';

export { abortableDelay, computeBackoffMs, isRecoverableConnectionError };

const DEFAULT_MAX_RETRIES = 3;
const DEFAULT_BASE_DELAY_MS = 3000;
const DEFAULT_FINAL_DELAY_MS = 60000;

function describeDropReason(err: unknown): string {
  return isConnectionRefusedError(err)
    ? 'The local model server was not reachable on its port'
    : 'The connection to the local model dropped mid-response';
}

export async function runWithAutoResume(opts: {
  initialText: string;
  signal: AbortSignal;
  execute: (inputText: string) => Promise<boolean>;
  post: (msg: unknown) => void;
  askHuman: (title: string, question: string, options: string[]) => Promise<{ skipped: boolean; selected: string[]; otherText: string }>;
  maxRetries?: number;
  baseDelayMs?: number;
  finalDelayMs?: number;
}): Promise<boolean> {
  const maxRetries = opts.maxRetries ?? DEFAULT_MAX_RETRIES;
  const baseDelayMs = opts.baseDelayMs ?? DEFAULT_BASE_DELAY_MS;
  const finalDelayMs = opts.finalDelayMs ?? DEFAULT_FINAL_DELAY_MS;
  const totalRetries = finalDelayMs > 0 ? maxRetries + 1 : maxRetries;
  let currentInput = opts.initialText;
  let retries = 0;
  let waitedMs = 0;
  while (!opts.signal.aborted) {
    try {
      return await opts.execute(currentInput);
    } catch (err) {
      if (opts.signal.aborted || (err instanceof Error && err.name === 'AbortError')) return false;
      if (!isRecoverableConnectionError(err)) throw err;
      currentInput = '/continue';
      if (retries < totalRetries) {
        retries++;
        const isFinal = finalDelayMs > 0 && retries === totalRetries;
        const waitMs = isFinal ? finalDelayMs : computeBackoffMs(retries, baseDelayMs);
        waitedMs += waitMs;
        const waitSec = Math.max(0, Math.round(waitMs / 1000));
        const label = isConnectionRefusedError(err) ? 'Model server unreachable' : 'Connection interrupted';
        const suffix = isFinal ? 'final retry ' : '';
        opts.post({ type: 'agentStatus', status: `${label} — ${suffix}retrying in ${waitSec}s (${retries}/${totalRetries})...`, phase: 'HARNESS' });
        if (retries === 1) {
          opts.post({ type: 'info', message: `${describeDropReason(err)}. Retrying automatically from the last checkpoint (up to ${totalRetries} times).` });
        }
        if (!(await abortableDelay(waitMs, opts.signal))) return false;
        continue;
      }
      const totalSec = Math.round(waitedMs / 1000);
      const esc = await opts.askHuman(
        'Harness Paused · Model Unreachable',
        `${describeDropReason(err)} after ${totalRetries} automatic checkpoint retries (~${totalSec}s). Once your local model server is ready, choose Retry to continue where Harness left off.`,
        ['Retry from Checkpoint', 'Stop Harness']
      );
      if (esc.skipped || opts.signal.aborted || esc.selected.some((s) => /stop/i.test(s))) {
        opts.post({ type: 'info', message: 'Harness paused cleanly at the last saved checkpoint.' });
        return false;
      }
      retries = 0;
      waitedMs = 0;
      opts.post({ type: 'info', message: 'Retrying Harness from the last saved checkpoint...' });
    }
  }
  return false;
}
