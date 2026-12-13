import * as vscode from 'vscode';
import { ProviderContext } from '../controllers/providerContext';
import { AutoTaskLedger } from '../../engine/modes/auto/taskLedger';
import { runAutoStateMachine } from '../../engine/modes/auto/autoStateMachine';
import { appendWorkLog } from '../../infra/storage/scratchpad';
import { isGitRepo } from '../../tools/tools';

export async function runAutoTurn(
  ctx: ProviderContext,
  modelId: string,
  text: string,
  resumeLedger?: AutoTaskLedger | null
): Promise<boolean> {
  const root = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
  if (!root) return false;

  const turnId = `auto_${Date.now()}`;
  ctx.sessionCtrl.markCheckpoint(turnId);
  ctx.sessionCtrl.uiMessages.push({ type: 'user', text });
  const ac = new AbortController();
  ctx.setAbortController(ac);
  ctx.post({ type: 'generationStart', turnId, phase: resumeLedger ? 'RESUME' : 'AUTO' });

  const postWithHistory = (raw: unknown) => {
    const msg = raw as Record<string, unknown>;
    if (msg?.type === 'info' && typeof msg.message === 'string') {
      ctx.sessionCtrl.uiMessages.push({ type: 'info', text: msg.message });
    } else if (msg?.type === 'error' && typeof msg.message === 'string') {
      ctx.sessionCtrl.uiMessages.push({ type: 'error', text: msg.message });
    }
    ctx.post(raw);
  };

  try {
    const res = await runAutoStateMachine(
      {
        client: ctx.client,
        modelId,
        root,
        signal: ac.signal,
        post: postWithHistory,
        recordSnapshots: (snaps) => ctx.sessionCtrl.recordSnapshots(turnId, snaps, 'auto'),
      },
      text,
      resumeLedger
    );
    if (!res.handled) {
      ctx.sessionCtrl.uiMessages.pop();
      return false;
    }
    void appendWorkLog({
      phase: 'AUTO',
      action: res.summary.slice(0, 130),
      detail: `Files: ${res.touchedFiles.join(', ') || 'none'} · Mode: auto`,
    });
    ctx.post({
      type: 'turnComplete',
      turnId,
      summary: res.summary,
      touchedFiles: res.touchedFiles,
      hasGitBranch: await isGitRepo(),
    });
    return true;
  } catch (err) {
    if (!(err instanceof Error && err.name === 'AbortError')) {
      const m = err instanceof Error ? err.message : String(err);
      postWithHistory({ type: 'error', message: `Auto state machine error: ${m}` });
    }
    return true;
  } finally {
    ctx.setAbortController(undefined);
    ctx.post({ type: 'generationEnd', turnId });
    await ctx.persistSession();
  }
}
