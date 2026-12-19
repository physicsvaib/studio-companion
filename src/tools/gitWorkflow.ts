import { execFile } from 'child_process';
import { promisify } from 'util';
import { getRuntimeHost } from '../core/host/runtimeHost';

const execFileAsync = promisify(execFile);

export async function isGitRepo(): Promise<boolean> {
  const cwd = getRuntimeHost().getWorkspaceRoot();
  if (!cwd) return false;
  try {
    await execFileAsync('git', ['rev-parse', '--is-inside-work-tree'], { cwd });
    return true;
  } catch (err) {
    void err;
    return false;
  }
}

export async function getCurrentGitBranch(): Promise<string | null> {
  const cwd = getRuntimeHost().getWorkspaceRoot();
  if (!cwd) return null;
  try {
    const { stdout } = await execFileAsync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd });
    return stdout.trim() || null;
  } catch (err) {
    void err;
    return null;
  }
}

export async function createExpressBranch(goalSlug: string): Promise<string | null> {
  const cwd = getRuntimeHost().getWorkspaceRoot();
  if (!cwd || !(await isGitRepo())) return null;
  const slug =
    goalSlug
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 28) || 'task';
  const branch = `express/${slug}-${Date.now().toString().slice(-5)}`;
  try {
    await execFileAsync('git', ['checkout', '-b', branch], { cwd });
    return branch;
  } catch (err) {
    void err;
    return null;
  }
}

export async function commitExpressHandoff(message: string): Promise<boolean> {
  const cwd = getRuntimeHost().getWorkspaceRoot();
  if (!cwd || !(await isGitRepo())) return false;
  try {
    const status = await execFileAsync('git', ['status', '--porcelain'], { cwd });
    if (!status.stdout.trim()) return false;
    await execFileAsync('git', ['add', '-A'], { cwd });
    await execFileAsync('git', ['commit', '-m', message], { cwd });
    return true;
  } catch (err) {
    void err;
    return false;
  }
}

export async function pushGitBranch(branch?: string): Promise<string> {
  const cwd = getRuntimeHost().getWorkspaceRoot();
  if (!cwd) throw new Error('No workspace folder open.');
  const target = branch || (await getCurrentGitBranch());
  if (!target) throw new Error('Could not determine current git branch.');
  const { stdout, stderr } = await execFileAsync('git', ['push', '-u', 'origin', target], {
    cwd,
    timeout: 30000,
  });
  return [stdout, stderr].filter(Boolean).join('\n') || `Pushed ${target} to origin.`;
}
