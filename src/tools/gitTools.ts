import { execFile } from 'child_process';
import { promisify } from 'util';
import { getRuntimeHost } from '../core/host/runtimeHost';
import { ensureStudioCompanionGitignored, isStudioCompanionPath } from '../infra/storage/gitIgnoreGuard';

export { commitExpressHandoff, createExpressBranch, getCurrentGitBranch, isGitRepo, pushGitBranch } from './gitWorkflow';

const execFileAsync = promisify(execFile);

export async function executeGitTool(
  name: string,
  args: Record<string, unknown>,
): Promise<{ output: string } | null> {
  const cwd = getRuntimeHost().getWorkspaceRoot();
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
      const { stdout } = await execFileAsync('git', ['log', '-n', String(limit), '--oneline', '--decorate'], { cwd });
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
      await ensureStudioCompanionGitignored(cwd);
      const files = Array.isArray(args.files) ? args.files.map(String).filter((f) => Boolean(f) && !isStudioCompanionPath(f)) : [];
      if (files.length > 0) await execFileAsync('git', ['add', '--', ...files], { cwd });
      else await execFileAsync('git', ['add', '-A', '--', '.', ':!.studio_companion'], { cwd });
      const statusRes = await execFileAsync('git', ['status', '--porcelain'], { cwd });
      if (!statusRes.stdout.trim()) return { output: 'Nothing to commit (working tree clean).' };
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
      const { stdout, stderr } = await execFileAsync('git', ['push', '-u', remote, branch], { cwd, timeout: 30000 });
      return { output: [stdout, stderr].filter(Boolean).join('\n') || `Pushed ${branch} to ${remote}` };
    }
    default:
      return null;
  }
}
