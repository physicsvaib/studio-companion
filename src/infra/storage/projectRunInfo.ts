import * as fs from 'fs';
import * as path from 'path';
import { ScannedFileInfo } from './projectPadScanner';

export function extractProjectRunSection(root: string, scanned: ScannedFileInfo[]): string[] {
  const cmds: string[] = [];
  const pkgPath = path.join(root, 'package.json');
  if (fs.existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8')) as { scripts?: Record<string, string> };
      for (const k of ['dev', 'start', 'build', 'test', 'package']) {
        if (pkg.scripts?.[k]) cmds.push(`- **${k}:** \`npm run ${k}\` (\`${pkg.scripts[k]}\`)`);
      }
    } catch { /* ignore */ }
  }
  if (fs.existsSync(path.join(root, 'pyproject.toml')) || fs.existsSync(path.join(root, 'uv.lock'))) {
    const useUv = fs.existsSync(path.join(root, 'uv.lock'));
    cmds.push(`- **test:** \`${useUv ? 'uv run pytest -q' : 'python3 -m pytest -q'}\``);
  }
  if (fs.existsSync(path.join(root, 'Cargo.toml'))) cmds.push('- **run / test:** `cargo run` / `cargo test`');
  if (fs.existsSync(path.join(root, 'go.mod'))) cmds.push('- **run / test:** `go run .` / `go test ./...`');

  const entries = scanned
    .map((f) => f.relPath)
    .filter((p) => /^(src\/)?(main|app|server|index|manage)\.(py|ts|js|go|rs)$/i.test(p))
    .slice(0, 4);
  if (entries.length) cmds.push(`- **entry points:** ${entries.map((e) => `\`${e}\``).join(', ')}`);

  let completedTail = '';
  try {
    const compPath = path.join(root, '.studio_companion', 'scratch_pad', 'completed.md');
    if (fs.existsSync(compPath)) {
      const lines = fs.readFileSync(compPath, 'utf8').split(/\r?\n/).filter((l) => l.startsWith('- '));
      if (lines.length) completedTail = lines.slice(-6).join('\n');
    }
  } catch { /* ignore */ }

  const out: string[] = [];
  if (cmds.length) out.push('## How to Run & Test', ...cmds, '');
  if (completedTail) out.push('## Recent Completed Work', completedTail, '');
  return out;
}
