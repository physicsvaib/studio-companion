import * as fs from 'fs';
import * as path from 'path';
import { getActiveWorkspaceRootPath } from './workspaceRoot';

export type ScratchPadFile =
  | 'goal.md'
  | 'user_given_context.md'
  | 'handoff.md'
  | 'extracted_entities.md'
  | 'relations.md'
  | 'problem_faced.md'
  | 'test_cases.md'
  | 'bdd_scenarios.md'
  | 'domain_model.md'
  | 'last_edited.md'
  | 'work_log.md'
  | 'completed.md'
  | 'target_folder.md'
  | 'guidance.md'
  | 'user_queries.md'
  | 'compaction_summary.md';

export interface HandoffTask {
  index: number;
  title: string;
  done: boolean;
  rawLine: string;
}

const SCRATCH_REL = ['.studio_companion', 'scratch_pad'];

function getScratchDirPath(): string {
  const root = getActiveWorkspaceRootPath();
  if (!root) throw new Error('Open a workspace folder to use Express Mode.');
  return path.join(root, ...SCRATCH_REL);
}

export function getScratchFilePath(file: ScratchPadFile): string {
  return path.join(getScratchDirPath(), file);
}

export async function ensureScratchPadDir(): Promise<void> {
  await fs.promises.mkdir(getScratchDirPath(), { recursive: true });
}

export async function writeScratchFile(file: ScratchPadFile, content: string): Promise<void> {
  await ensureScratchPadDir();
  await fs.promises.writeFile(getScratchFilePath(file), content.trim() + '\n', 'utf8');
}

export async function readScratchFile(file: ScratchPadFile): Promise<string> {
  try {
    return await fs.promises.readFile(getScratchFilePath(file), 'utf8');
  } catch {
    return '';
  }
}

export function parseHandoffTasks(handoffContent: string): HandoffTask[] {
  const tasks: HandoffTask[] = [];
  let idx = 0;
  for (const line of handoffContent.split('\n')) {
    const m = line.match(/^\s*-\s*\[( |x|X)\]\s+(.+)$/);
    if (!m) continue;
    tasks.push({ index: idx++, title: m[2].trim(), done: m[1].toLowerCase() === 'x', rawLine: line });
  }
  return tasks;
}

export async function markHandoffTaskDone(taskIndex: number, note?: string): Promise<void> {
  const content = await readScratchFile('handoff.md');
  if (!content) return;
  let current = 0;
  const updated = content
    .split('\n')
    .map((line) => {
      const m = line.match(/^(\s*-\s*\[)( |x|X)(\]\s+.+)$/);
      if (!m) return line;
      if (current !== taskIndex) {
        current++;
        return line;
      }
      current++;
      return `${m[1]}x${m[3]}${note ? ` — _${note}_` : ''}`;
    })
    .join('\n');
  await writeScratchFile('handoff.md', updated);
}

export * from './scratchpadProblems';
export * from './scratchpadLogs';
