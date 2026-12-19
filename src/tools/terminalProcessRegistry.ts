import { ChildProcess, execFile } from 'child_process';
import { readContextConfig } from '../core/config/contextConfig';
import { DEFAULT_TERMINAL_TIMEOUT_SECONDS, resolveClampedInt } from '../core/config/contextConfigTypes';
import { getRuntimeHost } from '../core/host/runtimeHost';
import { logWarn } from '../core/logging/logger';

interface ActiveProcEntry {
  child: ChildProcess;
  onForceFinish?: () => void;
}

const activeProcesses = new Map<string, ActiveProcEntry>();
let lastTerminalOutput = '';

export function getLastTerminalOutput(): string {
  return lastTerminalOutput;
}

export function registerTerminalProcess(callId: string, child: ChildProcess, onForceFinish?: () => void): void {
  activeProcesses.set(callId, { child, onForceFinish });
}

export function unregisterTerminalProcess(callId: string): void {
  activeProcesses.delete(callId);
}

export async function getTerminalTimeoutMs(): Promise<number> {
  const cfg = await readContextConfig();
  const hostVal = getRuntimeHost().getSetting<number>('terminalTimeoutSeconds');
  return resolveClampedInt(cfg.terminal_timeout_seconds, hostVal, DEFAULT_TERMINAL_TIMEOUT_SECONDS, 5, 600) * 1000;
}

export function formatTerminalResult(
  command: string,
  out: string,
  err: string,
  killedByTimeout: boolean,
  timeoutMs: number,
  signal: NodeJS.Signals | null,
  code: number | null,
): string {
  const combined = [out, err].filter(Boolean).join('\n--- stderr ---\n').trim();
  const body = (combined || '(command exited with no output)').slice(0, 12000);
  lastTerminalOutput = `$ ${command}\n${body}`.slice(0, 12000);
  if (killedByTimeout) {
    logWarn('Terminal', `Timeout cmd="${command}"`);
    return `Tool error: Command timed out after ${Math.round(timeoutMs / 1000)}s.\n${body}`;
  }
  if (signal) return `Tool error: Command terminated (${signal}).\n${body}`;
  if (code && code !== 0) {
    logWarn('Terminal', `Exit ${code} cmd="${command}"`);
    return `Tool error: Command failed (exit ${code}): ${command}\n${body}`;
  }
  return body;
}

function sendTreeSignal(child: ChildProcess, sig: NodeJS.Signals): void {
  const pid = child.pid;
  if (!pid) return;
  if (process.platform === 'win32') {
    execFile('taskkill', ['/pid', String(pid), '/T', '/F'], () => {});
    return;
  }
  try { process.kill(-pid, sig); }
  catch { try { child.kill(sig); } catch (err) { void err; } }
}

export function killTerminalProcess(callId: string): boolean {
  const entry = activeProcesses.get(callId);
  if (!entry) return false;
  sendTreeSignal(entry.child, 'SIGTERM');
  setTimeout(() => {
    if (!activeProcesses.has(callId)) return;
    sendTreeSignal(entry.child, 'SIGKILL');
    entry.onForceFinish?.();
  }, 600);
  return true;
}
