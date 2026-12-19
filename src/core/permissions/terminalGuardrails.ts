import * as path from 'path';
import { ensureTerminalConfig, readProjectSafePrefixes, SAFE_PROJECT_PREFIXES } from './terminalConfig';

export { ensureTerminalConfig };

export type TerminalGuardrailTier = 'safe_project' | 'requires_approval' | 'outside_project_escalate';

export interface TerminalGuardrailResult {
  tier: TerminalGuardrailTier;
  reason?: string;
}

const OUTSIDE_OR_DANGEROUS_PATTERNS: Array<{ re: RegExp; reason: string }> = [
  { re: /(^|\s|[\/\\])\.\.([\/\\\s]|$)/, reason: 'References parent directory (..) outside project boundary' },
  { re: /~[\/\\]/, reason: 'References home directory (~/) outside project boundary' },
  { re: /\b(sudo|su|doas|runas)\b/i, reason: 'Requests elevated/admin privileges' },
  { re: /\b(mkfs|dd\s+if=|shutdown|reboot|halt|format\s+[a-zA-Z]:)\b/i, reason: 'System-level disk or power command' },
  { re: /(?:^|[;&|]\s*|\s)(?:rm|rmdir|unlink|del|erase|rd|Remove-Item|git\s+rm)\b/i, reason: 'Removing files or directories requires human approval' },
  { re: /(curl|wget)\b[^|]*\|\s*(sh|bash|zsh|pwsh|powershell)/i, reason: 'Pipes remote download directly into a shell' },
  { re: /\b(git\s+push\s+.*--force|git\s+push\s+-f|npm\s+publish)\b/i, reason: 'Irreversible remote publish or force-push' },
];

export function evaluateTerminalCommand(
  command: string,
  workspaceRoot?: string,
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

  const absMatches = trimmed.match(/(?:^|\s)((?:\/[a-zA-Z0-9._-]+)+|[a-zA-Z]:[\/\\][^\s]+)/g) || [];
  for (const rawMatch of absMatches) {
    const candidate = rawMatch.trim();
    if (candidate === '/dev/null') continue;
    if (!workspaceRoot) {
      return {
        tier: 'outside_project_escalate',
        reason: `Absolute path (${candidate}) requires human verification`,
      };
    }
    const normalizedRoot = path.resolve(workspaceRoot);
    const normalizedCand = path.resolve(candidate);
    if (!normalizedCand.startsWith(normalizedRoot)) {
      return {
        tier: 'outside_project_escalate',
        reason: `References path outside project root (${candidate})`,
      };
    }
  }

  void readProjectSafePrefixes;
  void SAFE_PROJECT_PREFIXES;
  return { tier: 'safe_project' };
}
