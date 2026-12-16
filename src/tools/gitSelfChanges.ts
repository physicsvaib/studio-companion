import { getRuntimeHost } from '../core/host/runtimeHost';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { getCurrentGitBranch, isGitRepo, pushGitBranch } from './tools';

const execFileAsync = promisify(execFile);

export async function commitSelfChangesAndPush(
  touchedFiles: string[],
  commitMessage?: string,
  branchName?: string
): Promise<{ pushedBranch: string; committedFiles: string[]; output: string }> {
  const cwd = getRuntimeHost().getWorkspaceRoot();
  if (!cwd) {
    throw new Error('No workspace folder is open.');
  }
  if (!(await isGitRepo())) {
    throw new Error('This workspace is not a git repository. Skipping git commit/push.');
  }

  const targetBranch = branchName || (await getCurrentGitBranch());
  if (!targetBranch) {
    throw new Error('Could not determine the current git branch.');
  }

  const uniqueFiles = Array.from(new Set(touchedFiles.map((f) => f.trim()).filter(Boolean)));
  const committedFiles: string[] = [];

  if (uniqueFiles.length > 0) {
    const statusRes = await execFileAsync('git', ['status', '--porcelain', '--', ...uniqueFiles], { cwd });
    if (statusRes.stdout.trim()) {
      await execFileAsync('git', ['add', '--', ...uniqueFiles], { cwd });
      const msg = (commitMessage || '').trim() || `chore(studio-companion): update ${uniqueFiles.slice(0, 3).join(', ')}`;
      await execFileAsync('git', ['commit', '-m', msg], { cwd });
      committedFiles.push(...uniqueFiles);
    }
  }

  const pushOut = await pushGitBranch(targetBranch);
  return {
    pushedBranch: targetBranch,
    committedFiles,
    output: pushOut,
  };
}
