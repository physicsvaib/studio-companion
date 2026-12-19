import * as fs from 'fs';
import * as path from 'path';
import { getRuntimeHost } from '../host/runtimeHost';

export const SAFE_PROJECT_PREFIXES = [
  'npm test',
  'npm run ',
  'npx tsc',
  'npx vitest',
  'npx jest',
  'npx eslint',
  'npx prettier',
  'yarn test',
  'pnpm test',
  'pytest',
  'python -m pytest',
  'python3 -m pytest',
  'python -m unittest',
  'python3 -m unittest',
  'cargo test',
  'cargo check',
  'cargo build',
  'go test',
  'go vet',
  'go build',
  'mvn test',
  'gradle test',
  './gradlew test',
  'dotnet test',
  'git status',
  'git diff',
  'git log',
  'git branch',
  'ls',
  'dir',
  'pwd',
  'tsc ',
  'node --version',
  'python --version',
  'python3 --version',
];

export function readProjectSafePrefixes(workspaceRoot?: string): string[] {
  if (!workspaceRoot) return [];
  const cfgPath = path.join(workspaceRoot, '.studio_companion', 'config', 'terminal_config.json');
  const legacyPath = path.join(workspaceRoot, '.studio_companion', 'terminal_config.json');
  const targetPath = fs.existsSync(cfgPath) ? cfgPath : legacyPath;
  try {
    if (!fs.existsSync(targetPath)) return [];
    const raw = JSON.parse(fs.readFileSync(targetPath, 'utf8')) as {
      extra_safe_prefixes?: unknown;
    };
    if (!Array.isArray(raw.extra_safe_prefixes)) return [];
    return raw.extra_safe_prefixes
      .map((s) => String(s).trim().toLowerCase())
      .filter((s) => s.length > 0 && !/[;&|`$<>\n]/.test(s));
  } catch (err) {
    void err;
    return [];
  }
}

export function ensureTerminalConfig(): void {
  const root = getRuntimeHost().getWorkspaceRoot();
  if (!root) return;
  const legacyPath = path.join(root, '.studio_companion', 'terminal_config.json');
  const dir = path.join(root, '.studio_companion', 'config');
  const cfgPath = path.join(dir, 'terminal_config.json');
  try {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    if (!fs.existsSync(cfgPath)) {
      if (fs.existsSync(legacyPath)) {
        fs.renameSync(legacyPath, cfgPath);
        return;
      }
      fs.writeFileSync(
        cfgPath,
        JSON.stringify(
          {
            extra_safe_prefixes: [],
            notes:
              'Add project-safe command prefixes (e.g. "poetry run pytest", "make test") to allow auto-run in Auto/Express mode. Out-of-project paths and destructive commands still require human approval.',
          },
          null,
          2,
        ) + '\n',
        'utf8',
      );
    }
  } catch (err) {
    console.warn('[terminalGuardrails] cwd check failed:', err);
  }
}
