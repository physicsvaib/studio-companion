import * as fs from 'fs';
import * as path from 'path';

const IGNORE_ENTRY = '.studio_companion/';

export async function ensureStudioCompanionGitignored(root: string): Promise<boolean> {
  if (!root) return false;
  try {
    await fs.promises.access(path.join(root, '.git'));
  } catch {
    return false;
  }
  const giPath = path.join(root, '.gitignore');
  const existing = await fs.promises.readFile(giPath, 'utf8').catch(() => '');
  const lines = existing.split(/\r?\n/).map((l) => l.trim());
  if (lines.some((l) => l === '.studio_companion' || l === '.studio_companion/' || l === '/.studio_companion' || l === '/.studio_companion/')) {
    return false;
  }
  const sep = existing.length === 0 || existing.endsWith('\n') ? '' : '\n';
  await fs.promises.writeFile(giPath, `${existing}${sep}${IGNORE_ENTRY}\n`, 'utf8');
  return true;
}

export function isStudioCompanionPath(relPath: string): boolean {
  const norm = relPath.replace(/\\/g, '/').replace(/^\.\//, '');
  return norm === '.studio_companion' || norm.startsWith('.studio_companion/');
}
