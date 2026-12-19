import * as fs from 'fs';
import {
  getScratchFilePath,
  readScratchFile,
  writeScratchFile,
} from './scratchpad';
import { logWarn } from '../../core/logging/logger';

export * from './scratchpadReset';

export async function appendLastEdited(
  entries: Array<{ path: string; existed: boolean; added: number; removed: number; source?: string }>
): Promise<void> {
  if (entries.length === 0) return;
  const existing = await readScratchFile('last_edited.md');
  const header = existing.trim()
    ? existing.trim() + '\n'
    : '# Last Edited Files (Session)\n';
  const ts = new Date().toLocaleTimeString();
  const lines = entries.map((e) => {
    const kind = e.existed ? 'MODIFIED' : 'CREATED';
    const src = e.source ? ` [${e.source}]` : '';
    return `- [${ts}]${src} **${kind}** \`${e.path}\` (+${e.added} / -${e.removed})`;
  });
  await writeScratchFile('last_edited.md', header + lines.join('\n'));
}

export async function markLastEditedCompleted(): Promise<void> {
  const existing = await readScratchFile('last_edited.md');
  if (!existing.trim()) return;
  if (existing.includes('## Session Completed')) return;
  await writeScratchFile(
    'last_edited.md',
    `${existing.trim()}\n\n## Session Completed (${new Date().toLocaleString()})`
  );
}

export async function clearLastEdited(): Promise<void> {
  try {
    await fs.promises.unlink(getScratchFilePath('last_edited.md'));
  } catch (err) {
    logWarn('ScratchpadLogs', 'last_edited.md reset skipped', err);
  }
}

export async function appendCompletedRecord(phase: string, summary: string): Promise<void> {
  try {
    const existing = await readScratchFile('completed.md');
    const lines = existing.split('\n').map((s) => s.trim()).filter((s) => s.startsWith('- ['));
    const ts = new Date().toISOString().slice(0, 19).replace('T', ' ');
    const clean = summary.replace(/\s+/g, ' ').trim().slice(0, 180);
    if (!clean) return;
    lines.push(`- [${ts}] [${phase}] ${clean}`);
    await writeScratchFile('completed.md', `# Completed Work Record\n${lines.slice(-50).join('\n')}`);
  } catch (err) {
    logWarn('ScratchpadLogs', 'completed.md append skipped', err);
  }
}

export async function appendWorkLog(entry: {
  phase: string;
  action: string;
  detail?: string;
}): Promise<void> {
  try {
    const existing = await readScratchFile('work_log.md');
    const entries = existing
      .split(/(?=^- \*\*\[)/m)
      .map((s) => s.trim())
      .filter((s) => s.startsWith('- **['));
    const ts = new Date().toISOString().slice(0, 19).replace('T', ' ');
    const line1 = entry.action.replace(/\s+/g, ' ').trim().slice(0, 140);
    const line2 = (entry.detail || 'No file changes recorded.').replace(/\s+/g, ' ').trim().slice(0, 180);
    entries.push(`- **[${ts}] [${entry.phase}]** ${line1}\n  ${line2}`);
    await writeScratchFile('work_log.md', `# Studio Companion Work Log (Latest 8)\n${entries.slice(-8).join('\n')}`);
    if (entry.phase !== 'ERROR' && entry.phase !== 'SYSTEM') {
      await appendCompletedRecord(entry.phase, entry.action);
    }
  } catch (err) {
    logWarn('ScratchpadLogs', 'work_log.md append skipped', err);
  }
}

export async function appendUserQuery(kind: 'PROMPT' | 'STEERING', text: string, mode?: string): Promise<void> {
  try {
    const clean = text.replace(/\s+/g, ' ').trim().slice(0, 320);
    if (!clean) return;
    const existing = await readScratchFile('user_queries.md');
    const lines = existing.split('\n').map((s) => s.trim()).filter((s) => s.startsWith('- ['));
    const ts = new Date().toISOString().slice(0, 19).replace('T', ' ');
    const tag = mode ? `${kind}:${mode}` : kind;
    lines.push(`- [${ts}] [${tag}] ${clean}`);
    await writeScratchFile('user_queries.md', `# User Queries & Steering History\n${lines.slice(-40).join('\n')}`);
  } catch (err) {
    logWarn('ScratchpadLogs', 'user_queries.md append skipped', err);
  }
}
