import { getRuntimeHost } from '../../core/host/runtimeHost';
import { getActiveWorkspaceRootPath } from '../../infra/storage/workspaceRoot';
import { exec } from 'child_process';
import { promisify } from 'util';
import { getLastTerminalOutput } from '../../tools/terminalExec';

const execAsync = promisify(exec);

export async function resolveSmartMentions(text: string): Promise<string[]> {
  const blocks: string[] = [];

  if (/(?:^|\s)@problems\b/i.test(text)) {
    const raw = getRuntimeHost().editor?.getDiagnostics?.() ?? [];
    const items = raw
      .filter((line) => /\[(Error|Warning)\]/i.test(line))
      .slice(0, 40)
      .map((line) => line.replace(/\[Error\]/i, '[ERROR]').replace(/\[Warning\]/i, '[WARN]'));
    blocks.push(`=== @problems (Workspace Diagnostics) ===\n${items.length ? items.join('\n') : 'No errors or warnings.'}`);
  }

  if (/(?:^|\s)@diff\b/i.test(text)) {
    const root = getActiveWorkspaceRootPath();
    if (root) {
      try {
        let { stdout } = await execAsync('git diff', { cwd: root, timeout: 5000, maxBuffer: 512 * 1024 });
        if (!stdout.trim()) {
          ({ stdout } = await execAsync('git diff --cached', { cwd: root, timeout: 5000, maxBuffer: 512 * 1024 }));
        }
        blocks.push(`=== @diff (Git Diff) ===\n${(stdout.trim() || '(no uncommitted changes)').slice(0, 6000)}`);
      } catch {
        blocks.push('=== @diff (Git Diff) ===\n(git diff unavailable)');
      }
    }
  }

  if (/(?:^|\s)@terminal\b/i.test(text)) {
    const last = getLastTerminalOutput();
    blocks.push(`=== @terminal (Last Terminal Output) ===\n${last || '(no terminal output recorded yet)'}`);
  }

  return blocks;
}
