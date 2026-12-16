import * as fs from 'fs';
import {
  ScratchPadFile,
  getScratchFilePath,
  readScratchFile,
  writeScratchFile,
} from './scratchpad';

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
  } catch {
    // Ignore if not present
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
  } catch { /* Non-fatal if workspace is unavailable */ }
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
  } catch { /* Non-fatal if workspace is unavailable */ }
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
  } catch { /* Non-fatal if workspace is unavailable */ }
}

const RESET_TEMPLATES: Partial<Record<ScratchPadFile, string>> = {
  'goal.md': '# Current Goal\n\n_None yet._',
  'user_queries.md': '# User Queries & Steering History\n\n_None yet._',
  'user_given_context.md': '# User Context\n\n_None yet._',
  'handoff.md': '# Handoff Tasks\n\n_No pending tasks._',
  'extracted_entities.md': '# Extracted Entities\n\n_None yet._',
  'relations.md': '# Entity Relations\n\n_None yet._',
  'problem_faced.md': '# Problems Faced\n\n_None yet._',
  'test_cases.md': '# Test Cases\n\n_None yet._',
  'bdd_scenarios.md': '# BDD Scenarios\n\n_None yet._',
  'domain_model.md': '# Domain Model\n\n_None yet._',
  'last_edited.md': '# Last Edited Files\n\n_None yet._',
  'target_folder.md': '# Target Working Folder\n\n_Not selected._',
  'compaction_summary.md': '# Compaction Summary\n\n_None yet._',
};

export async function clearSessionScratchFiles(): Promise<void> {
  for (const [file, template] of Object.entries(RESET_TEMPLATES) as Array<[ScratchPadFile, string]>) {
    try {
      await writeScratchFile(file, template);
    } catch {
      // Non-fatal if workspace is unavailable
    }
  }
}

export async function getSavedTargetFolder(): Promise<string | null> {
  const raw = (await readScratchFile('target_folder.md')).trim();
  if (!raw) return null;
  const m = raw.match(/^Target Folder:\s*(.+)$/m);
  return m ? m[1].trim() : null;
}

export async function setSavedTargetFolder(folder: string): Promise<void> {
  await writeScratchFile(
    'target_folder.md',
    `# Target Working Folder\n\nTarget Folder: ${folder}\n`
  );
}

export async function snapshotSessionScratchFiles(): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for (const file of Object.keys(RESET_TEMPLATES) as ScratchPadFile[]) {
    const content = (await readScratchFile(file)).trim();
    if (content && !/^#[^\n]+\n+_(None yet|No pending tasks|Not selected)\._$/i.test(content)) {
      out[file] = content;
    }
  }
  return out;
}

export async function restoreSessionScratchFiles(snapshot?: Record<string, string>): Promise<void> {
  await clearSessionScratchFiles();
  if (!snapshot) return;
  for (const [file, content] of Object.entries(snapshot)) {
    if (file in RESET_TEMPLATES && typeof content === 'string' && content.trim()) {
      try {
        await writeScratchFile(file as ScratchPadFile, content);
      } catch {
        // Non-fatal
      }
    }
  }
}
