import { ProviderContext } from './providerContextTypes';

function formatRevertNote(entries: Array<{ filePath: string; existed: boolean }>): string {
  const lines = entries.map((e) => `- ${e.filePath} (${e.existed ? 'restored to previous content' : 'deleted because it did not exist before'})`);
  return `[System state update: The user reverted ${entries.length} file(s). Current disk state:\n${lines.join('\n')}\nRe-read files before editing, and use create_file for any deleted file.]`;
}

export async function undoFileAndRecordHistory(ctx: ProviderContext, filePath: string): Promise<void> {
  const prev = ctx.sessionCtrl.changedFiles.getAll().find((f) => f.filePath === filePath);
  if (!(await ctx.sessionCtrl.changedFiles.undo(filePath))) return;
  if (prev) ctx.sessionCtrl.history.push({ role: 'user', content: formatRevertNote([{ filePath: prev.filePath, existed: prev.existed }]) });
  ctx.sessionCtrl.emitChangedFiles(ctx.getMode());
  void ctx.persistSession();
  ctx.post({ type: 'info', message: `Reverted ${filePath}.` });
}

export async function undoAllFilesAndRecordHistory(ctx: ProviderContext): Promise<void> {
  const all = ctx.sessionCtrl.changedFiles.getAll().map((f) => ({ filePath: f.filePath, existed: f.existed }));
  const count = await ctx.sessionCtrl.changedFiles.undoAll();
  if (all.length > 0) ctx.sessionCtrl.history.push({ role: 'user', content: formatRevertNote(all) });
  ctx.sessionCtrl.emitChangedFiles(ctx.getMode());
  void ctx.persistSession();
  ctx.post({ type: 'info', message: `Reverted ${count} file(s).` });
}
