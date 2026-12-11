import * as vscode from 'vscode';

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
  | 'guidance.md';

export interface HandoffTask {
  index: number;
  title: string;
  done: boolean;
  rawLine: string;
}

const SCRATCH_REL = ['.studio_companion', 'scratch_pad'];

function getScratchDirUri(): vscode.Uri {
  const root = vscode.workspace.workspaceFolders?.[0]?.uri;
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
    await vscode.workspace.fs.delete(getScratchFileUri('last_edited.md'), { useTrash: false });
  } catch {
    // Ignore if not present
  }
}

export async function appendWorkLog(entry: {
  phase: string;
  action: string;
  detail?: string;
}): Promise<void> {
  try {
    const existing = await readScratchFile('work_log.md');
    const header = existing.trim()
      ? existing.trim() + '\n'
      : '# Studio Companion Work Log\n';
    const ts = new Date().toISOString();
    const cleanDetail = entry.detail
      ? '\n  ' + entry.detail.replace(/\r?\n/g, '\n  ').slice(0, 600)
      : '';
    const line = `- **[${ts}] [${entry.phase}]** ${entry.action}${cleanDetail}`;
    await writeScratchFile('work_log.md', header + line);
  } catch {
    // Non-fatal if workspace is unavailable
  }
}

export async function clearSessionScratchFiles(): Promise<void> {
  const targets: ScratchPadFile[] = [
    'goal.md',
    'user_given_context.md',
    'handoff.md',
    'extracted_entities.md',
    'relations.md',
    'problem_faced.md',
    'test_cases.md',
    'bdd_scenarios.md',
    'domain_model.md',
    'last_edited.md',
    'target_folder.md',
  ];
  for (const file of targets) {
    try {
      await vscode.workspace.fs.delete(getScratchFileUri(file), { useTrash: false });
    } catch {
      // Ignore missing files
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
