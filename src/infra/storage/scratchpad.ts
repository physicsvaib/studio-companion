import * as vscode from 'vscode';
import { getActiveWorkspaceRootUri } from './workspaceRoot';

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
  | 'target_folder.md'
  | 'guidance.md'
  | 'compaction_summary.md';

export interface HandoffTask {
  index: number;
  title: string;
  done: boolean;
  rawLine: string;
}

const SCRATCH_REL = ['.studio_companion', 'scratch_pad'];

function getScratchDirUri(): vscode.Uri {
  const root = getActiveWorkspaceRootUri();
  if (!root) {
    throw new Error('Open a workspace folder to use Express Mode.');
  }
  return vscode.Uri.joinPath(root, ...SCRATCH_REL);
}

export function getScratchFileUri(file: ScratchPadFile): vscode.Uri {
  return vscode.Uri.joinPath(getScratchDirUri(), file);
}

export async function ensureScratchPadDir(): Promise<void> {
  await vscode.workspace.fs.createDirectory(getScratchDirUri());
}

export async function writeScratchFile(file: ScratchPadFile, content: string): Promise<void> {
  await ensureScratchPadDir();
  const uri = getScratchFileUri(file);
  await vscode.workspace.fs.writeFile(uri, Buffer.from(content.trim() + '\n', 'utf8'));
}

export async function readScratchFile(file: ScratchPadFile): Promise<string> {
  try {
    const bytes = await vscode.workspace.fs.readFile(getScratchFileUri(file));
    return Buffer.from(bytes).toString('utf8');
  } catch {
    return '';
  }
}

export function parseHandoffTasks(handoffContent: string): HandoffTask[] {
  const tasks: HandoffTask[] = [];
  const lines = handoffContent.split('\n');
  let idx = 0;
  for (const line of lines) {
    const m = line.match(/^\s*-\s*\[( |x|X)\]\s+(.+)$/);
    if (m) {
      tasks.push({
        index: idx++,
        title: m[2].trim(),
        done: m[1].toLowerCase() === 'x',
        rawLine: line,
      });
    }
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
      if (m) {
        if (current === taskIndex) {
          current++;
          const suffix = note ? ` — _${note}_` : '';
          return `${m[1]}x${m[3]}${suffix}`;
        }
        current++;
      }
      return line;
    })
    .join('\n');

  await writeScratchFile('handoff.md', updated);
}

export async function appendProblemFaced(entry: {
  taskTitle: string;
  attempt: number;
  problem: string;
  solution?: string;
}): Promise<void> {
  const existing = await readScratchFile('problem_faced.md');
  const header = existing.trim() ? existing.trim() + '\n\n' : '# Problems Faced & Solutions\n\n';
  const block = [
    `## Task: ${entry.taskTitle} (Attempt ${entry.attempt})`,
    `- **Problem:** ${entry.problem}`,
    `- **Solution:** ${entry.solution || '_Pending resolution_'}`,
  ].join('\n');

  await writeScratchFile('problem_faced.md', header + block);
}

export async function updateLastProblemSolution(solution: string): Promise<void> {
  const existing = await readScratchFile('problem_faced.md');
  if (!existing) return;
  const updated = existing.replace(
    /(- \*\*Solution:\*\* )_Pending resolution_(?![\s\S]*_Pending resolution_)/,
    `$1${solution}`
  );
  await writeScratchFile('problem_faced.md', updated);
}

export async function getRecentProblemsSlice(maxChars = 1600): Promise<string> {
  const content = await readScratchFile('problem_faced.md');
  if (!content.trim()) return '';
  return content.length > maxChars ? '...' + content.slice(-maxChars) : content;
}

export * from './scratchpadLogs';
