import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';

export const execFileAsync = promisify(execFile);

export async function resolveBinaryPath(cmd: string): Promise<string | null> {
  if (!cmd) return null;
  if (path.isAbsolute(cmd) && fs.existsSync(cmd)) return cmd;
  const checker = process.platform === 'win32' ? 'where' : 'which';
  try {
    const { stdout } = await execFileAsync(checker, [cmd]);
    const first = stdout.split(/\r?\n/).map((s) => s.trim()).find(Boolean);
    if (first) return first;
  } catch (err) {
    void err;
  }
  const home = os.homedir();
  const dirs = process.platform === 'win32'
    ? [
        path.join(home, '.local', 'bin'),
        path.join(home, 'scoop', 'shims'),
        path.join(process.env.ProgramData || 'C:\\ProgramData', 'chocolatey', 'bin'),
      ]
    : [
        path.join(home, '.local', 'bin'),
        path.join(home, '.cargo', 'bin'),
        path.join(home, 'bin'),
        '/opt/homebrew/bin',
        '/usr/local/bin',
      ];
  const exts = process.platform === 'win32' && !/\.(exe|cmd|bat)$/i.test(cmd) ? ['', '.exe', '.cmd', '.bat'] : [''];
  for (const dir of dirs) {
    for (const ext of exts) {
      const full = path.join(dir, cmd + ext);
      if (fs.existsSync(full)) return full;
    }
  }
  return null;
}

export async function commandExists(cmd: string): Promise<boolean> {
  return (await resolveBinaryPath(cmd)) !== null;
}
