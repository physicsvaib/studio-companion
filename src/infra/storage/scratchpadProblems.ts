import { readScratchFile, writeScratchFile } from './scratchpad';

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
