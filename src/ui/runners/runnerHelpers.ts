import { refreshProjectIndexFast } from '../../infra/storage/projectIndex';
import { refreshProjectPadFast } from '../../infra/storage/projectPad';
import { appendWorkLog } from '../../infra/storage/scratchpad';
import { isGitRepo } from '../../tools/tools';
import { ProviderContext } from '../controllers/providerContext';

export function createRunnerPostWithHistory(ctx: ProviderContext, trackStream = false) {
  let streamBuf = '';
  const flushStream = () => {
    if (trackStream && streamBuf.trim()) ctx.sessionCtrl.uiMessages.push({ type: 'assistant', text: streamBuf });
    streamBuf = '';
  };
  const post = (raw: unknown) => {
    const msg = raw as Record<string, unknown>;
    if (trackStream && msg?.type === 'streamToken' && typeof msg.delta === 'string') {
      streamBuf += msg.delta;
    } else if (trackStream && msg?.type === 'assistantTurnEnd') {
      flushStream();
    } else if (msg?.type === 'info' && typeof msg.message === 'string') {
      ctx.sessionCtrl.uiMessages.push({ type: 'info', text: msg.message });
    } else if (msg?.type === 'error' && typeof msg.message === 'string') {
      ctx.sessionCtrl.uiMessages.push({ type: 'error', text: msg.message });
    }
    ctx.post(raw);
  };
  return { post, flushStream };
}

export async function finalizeStateMachineTurn(
  ctx: ProviderContext,
  turnId: string,
  mode: 'auto' | 'probe',
  res: { handled: boolean; summary: string; touchedFiles: string[] }
): Promise<boolean> {
  if (!res.handled) {
    ctx.sessionCtrl.uiMessages.pop();
    return false;
  }
  await Promise.all([refreshProjectPadFast(), refreshProjectIndexFast()]);
  void appendWorkLog({
    phase: mode.toUpperCase(),
    action: res.summary.slice(0, 130),
    detail: `Files: ${res.touchedFiles.join(', ') || 'none'} · Mode: ${mode}`,
  });
  ctx.post({
    type: 'turnComplete',
    turnId,
    summary: res.summary,
    touchedFiles: res.touchedFiles,
    hasGitBranch: await isGitRepo(),
  });
  return true;
}
