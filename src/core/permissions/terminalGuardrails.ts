import { getRuntimeHost } from '../host/runtimeHost';
import * as fs from 'fs';
import * as path from 'path';

export type TerminalGuardrailTier = 'safe_project' | 'requires_approval' | 'outside_project_escalate';

export interface TerminalGuardrailResult {
  tier: TerminalGuardrailTier;
  reason?: string;
}

const SAFE_PROJECT_PREFIXES = [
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

const OUTSIDE_OR_DANGEROUS_PATTERNS: Array<{ re: RegExp; reason: string }> = [
  { re: /(^|\s|[\/\\])\.\.([\/\\\s]|$)/, reason: 'References parent directory (..) outside project boundary' },
  { re: /~[\/\\]/, reason: 'References home directory (~/) outside project boundary' },
  { re: /\b(sudo|su|doas|runas)\b/i, reason: 'Requests elevated/admin privileges' },
  { re: /\b(mkfs|dd\s+if=|shutdown|reboot|halt|format\s+[a-zA-Z]:)\b/i, reason: 'System-level disk or power command' },
  { re: /(?:^|[;&|]\s*|\s)(?:rm|rmdir|unlink|del|erase|rd|Remove-Item|git\s+rm)\b/i, reason: 'Removing files or directories requires human approval' },
  { re: /(curl|wget)\b[^|]*\|\s*(sh|bash|zsh|pwsh|powershell)/i, reason: 'Pipes remote download directly into a shell' },
  { re: /\b(git\s+push\s+.*--force|git\s+push\s+-f|npm\s+publish)\b/i, reason: 'Irreversible remote publish or force-push' },
];


function readProjectSafePrefixes(workspaceRoot?: string): string[] {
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
  } catch {
    return [];
  }
}

export function evaluateTerminalCommand(
  command: string,
  workspaceRoot?: string
): TerminalGuardrailResult {
  const trimmed = command.trim();
  if (!trimmed) {
    return { tier: 'requires_approval', reason: 'Empty command' };
  }

  for (const { re, reason } of OUTSIDE_OR_DANGEROUS_PATTERNS) {
    if (re.test(trimmed)) {
      return { tier: 'outside_project_escalate', reason };
    }
  }

  // Check absolute Unix/Windows paths that point outside workspaceRoot
  const absMatches = trimmed.match(/(?:^|\s)((?:\/[a-zA-Z0-9._-]+)+|[a-zA-Z]:[\/\\][^\s]+)/g) || [];
  for (const rawMatch of absMatches) {
    const candidate = rawMatch.trim();
    if (candidate === '/dev/null') continue;
    if (workspaceRoot) {
      const normalizedRoot = path.resolve(workspaceRoot);
      const normalizedCand = path.resolve(candidate);
      if (!normalizedCand.startsWith(normalizedRoot)) {
        return {
          tier: 'outside_project_escalate',
          reason: `References path outside project root (${candidate})`,
        };
      }
    } else {
      return {
        tier: 'outside_project_escalate',
        reason: `Absolute path (${candidate}) requires human verification`,
      };
    }
  }

  // Everything scoped inside the current project directory runs without guardrail prompts
  void readProjectSafePrefixes;
  void SAFE_PROJECT_PREFIXES;
  return { tier: 'safe_project' };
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
          2
        ) + '\n',
        'utf8'
      );
    }
  } catch {
    // Non-fatal
  }
}
