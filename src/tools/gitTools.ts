import * as vscode from 'vscode';
import { execFile } from 'child_process';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);

export async function isGitRepo(): Promise<boolean> {
  const cwd = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
  if (!cwd) return false;
  try {
    await execFileAsync('git', ['rev-parse', '--is-inside-work-tree'], { cwd });
    return true;
  } catch {
    return false;
  }
}

export async function getCurrentGitBranch(): Promise<string | null> {
  const cwd = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
  if (!cwd) return null;
  try {
    const { stdout } = await execFileAsync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd });
    return stdout.trim() || null;
  } catch {
    return null;
  }
}

export async function createExpressBranch(goalSlug: string): Promise<string | null> {
  const cwd = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
  if (!cwd || !(await isGitRepo())) return null;
  const slug = goalSlug
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 28) || 'task';
  const branch = `express/${slug}-${Date.now().toString().slice(-5)}`;
  try {
    await execFileAsync('git', ['checkout', '-b', branch], { cwd });
    return branch;
  } catch {
    return null;
  }
}

export async function commitExpressHandoff(message: string): Promise<boolean> {
  const cwd = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
  if (!cwd || !(await isGitRepo())) return false;
  try {
    const status = await execFileAsync('git', ['status', '--porcelain'], { cwd });
    if (!status.stdout.trim()) return false;
    await execFileAsync('git', ['add', '-A'], { cwd });
    await execFileAsync('git', ['commit', '-m', message], { cwd });
    return true;
  } catch {
    return false;
  }
}

export async function pushGitBranch(branch?: string): Promise<string> {
  const cwd = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
  if (!cwd) throw new Error('No workspace folder open.');
  const target = branch || (await getCurrentGitBranch());
  if (!target) throw new Error('Could not determine current git branch.');
  const { stdout, stderr } = await execFileAsync('git', ['push', '-u', 'origin', target], {
    cwd,
    timeout: 30000,
  });
  return [stdout, stderr].filter(Boolean).join('\n') || `Pushed ${target} to origin.`;
}

export async function executeGitTool(
  name: string,
  args: Record<string, unknown>
): Promise<{ output: string } | null> {
  const cwd = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
  if (!name.startsWith('git_')) return null;
  if (!cwd) return { output: 'Error: No workspace folder open.' };

  switch (name) {
    case 'git_status': {
      const { stdout } = await execFileAsync('git', ['status', '--short', '--branch'], { cwd });
      return { output: (stdout || '(clean working tree)').slice(0, 8000) };
    }
    case 'git_diff': {
      const gitArgs = ['diff'];
      if (args.staged) gitArgs.push('--staged');
      if (args.path) gitArgs.push('--', String(args.path));
      const { stdout } = await execFileAsync('git', gitArgs, { cwd, maxBuffer: 1024 * 1024 });
      return { output: (stdout || '(no diff)').slice(0, 12000) };
    }
    case 'git_log': {
      const limit = Math.min(30, Math.max(1, Number(args.limit) || 10));
      const { stdout } = await execFileAsync(
        'git',
        ['log', '-n', String(limit), '--oneline', '--decorate'],
        { cwd }
      );
      return { output: (stdout || '(no commits)').slice(0, 8000) };
    }
    case 'git_create_branch': {
      const branch = String(args.branch || '').trim().replace(/[^a-zA-Z0-9._/-]/g, '-');
      if (!branch) return { output: 'Error: Branch name is required.' };
      const { stdout, stderr } = await execFileAsync('git', ['checkout', '-b', branch], { cwd });
      return { output: [stdout, stderr].filter(Boolean).join('\n') || `Switched to new branch ${branch}` };
    }
    case 'git_commit': {
      const msg = String(args.message || '').trim();
      if (!msg) return { output: 'Error: Commit message is required.' };
      const files = Array.isArray(args.files) ? args.files.map(String).filter(Boolean) : [];
      if (files.length > 0) {
        await execFileAsync('git', ['add', '--', ...files], { cwd });
      } else {
        await execFileAsync('git', ['add', '-A'], { cwd });
      }
      const statusRes = await execFileAsync('git', ['status', '--porcelain'], { cwd });
      if (!statusRes.stdout.trim()) {
        return { output: 'Nothing to commit (working tree clean).' };
      }
      const { stdout, stderr } = await execFileAsync('git', ['commit', '-m', msg], { cwd });
      return { output: [stdout, stderr].filter(Boolean).join('\n').slice(0, 8000) };
    }
    case 'git_push': {
      const remote = String(args.remote || 'origin').trim() || 'origin';
      let branch = args.branch ? String(args.branch).trim() : '';
      if (!branch) {
        const bRes = await execFileAsync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd });
        branch = bRes.stdout.trim();
      }
      const { stdout, stderr } = await execFileAsync('git', ['push', '-u', remote, branch], {
        cwd,
        timeout: 30000,
      });
      return { output: [stdout, stderr].filter(Boolean).join('\n') || `Pushed ${branch} to ${remote}` };
    }
    default:
      return null;
  }
}
