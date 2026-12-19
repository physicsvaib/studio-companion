import {
  ScratchPadFile,
  readScratchFile,
  writeScratchFile,
} from './scratchpad';
import { logWarn } from '../../core/logging/logger';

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
    } catch (err) {
      logWarn('Scratchpad', `Reset write skipped for ${file}`, err);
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
      } catch (err) {
        logWarn('Scratchpad', `Restore write skipped for ${file}`, err);
      }
    }
  }
}
