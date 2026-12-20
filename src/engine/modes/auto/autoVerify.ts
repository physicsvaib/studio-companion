import * as fs from 'fs';
import * as path from 'path';
import { getRuntimeHost } from '../../../core/host/runtimeHost';
import { getTerminalTimeoutMs, runStreamingTerminal } from '../../../tools/terminalExec';

export function getMaxAutoFixAttempts(): number {
  const raw = Number(getRuntimeHost().getSetting<number>('maxAutoFixAttempts'));
  if (!Number.isFinite(raw) || raw < 1) return 5;
  return Math.min(20, Math.round(raw));
}

export function isMissingRunnerOutput(output: string): boolean {
  return /Tool error: Command failed \(exit (?:127|5)\)|command not found|no tests ran\b|No module named ['"]?pytest['"]?/i.test(output);
}

export function buildPytestFallbackCommand(cmd: string, root: string): string | null {
  const trimmed = cmd.trim();
  if (!/^pytest(?:\s|$)/i.test(trimmed)) return null;
  const rest = trimmed.slice(6).trim();
  const suffix = rest ? ` ${rest}` : '';
  if (fs.existsSync(path.join(root, 'uv.lock'))) return `uv run pytest${suffix}`;
  return `python3 -m pytest${suffix}`;
}

export async function runAutoVerifyCommand(
  cmd: string,
  root: string
): Promise<{ output: string; effectiveCmd: string; missingRunner: boolean }> {
  let effectiveCmd = cmd;
  const timeoutMs = await getTerminalTimeoutMs();
  let output = await runStreamingTerminal(`auto_verify_${Date.now()}`, effectiveCmd, root, undefined, timeoutMs);
  if (/^Tool error:/i.test(output) && isMissingRunnerOutput(output)) {
    const fallback = buildPytestFallbackCommand(effectiveCmd, root);
    if (fallback) {
      effectiveCmd = fallback;
      output = await runStreamingTerminal(`auto_verify_${Date.now()}_fb`, effectiveCmd, root, undefined, timeoutMs);
    }
  }
  const missingRunner = /^Tool error:/i.test(output) && isMissingRunnerOutput(output);
  return { output, effectiveCmd, missingRunner };
}
