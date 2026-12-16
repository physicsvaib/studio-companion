import * as fs from 'fs';
import * as path from 'path';
import { getRuntimeHost } from '../../core/host/runtimeHost';

const IGNORE_DIRS = new Set(['node_modules', '.git', 'dist', '__pycache__', '.venv', '.studio_companion']);

function globToRegex(glob: string): RegExp {
  const clean = glob.trim();
  if (!clean || clean === '**/*' || clean === '*') return /.*/;
  const expanded = clean.startsWith('{') && clean.endsWith('}')
    ? clean.slice(1, -1).split(',').map((s) => s.trim()).filter(Boolean)
    : clean.split(',').map((s) => s.trim()).filter(Boolean);
  const parts = expanded.map((g) => {
    const escaped = g.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*\//g, '(?:.*/)?').replace(/\*\*/g, '.*').replace(/\*/g, '[^/]*');
    return `^${escaped}$`;
  });
  return new RegExp(parts.join('|'), 'i');
}

export async function findWorkspaceFiles(glob = '**/*', limit = 200): Promise<string[]> {
  const host = getRuntimeHost();
  if (host.editor?.findFiles) {
    return host.editor.findFiles(glob, '**/{node_modules,.git,dist,__pycache__,.venv}/**', limit);
  }
  const root = host.getWorkspaceRoot();
  if (!root) return [];
  const re = globToRegex(glob);
  const out: string[] = [];

  async function walk(dir: string): Promise<void> {
    if (out.length >= limit) return;
    let entries: fs.Dirent[];
    try { entries = await fs.promises.readdir(dir, { withFileTypes: true }); }
    catch { return; }
    for (const ent of entries) {
      if (out.length >= limit) break;
      if (IGNORE_DIRS.has(ent.name)) continue;
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) {
        await walk(full);
      } else if (ent.isFile()) {
        const rel = path.relative(root!, full).replace(/\\/g, '/');
        if (re.test(rel)) out.push(rel);
      }
    }
  }

  await walk(root);
  return out.sort();
}
