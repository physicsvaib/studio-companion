import { ChildProcess, spawn } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { logInfo, logWarn } from '../core/logging/logger';

const activeProcesses = new Map<string, ChildProcess>();
let lastTerminalOutput = '';

export function getLastTerminalOutput(): string {
  return lastTerminalOutput;
}

export function killTerminalProcess(callId: string): boolean {
  const child = activeProcesses.get(callId);
  if (!child) return false;
  try {
    child.kill('SIGTERM');
    setTimeout(() => {
      if (!child.killed) {
        try { child.kill('SIGKILL'); } catch { /* ignore */ }
      }
    }, 1000);
    return true;
  } catch {
    return false;
  }
}

export function runStreamingTerminal(
  callId: string,
  command: string,
  cwd: string,
  onChunk?: (chunk: string) => void,
  timeoutMs = 45000
): Promise<string> {
  return new Promise((resolve) => {
    const env: NodeJS.ProcessEnv = { ...process.env };
    const extraBins: string[] = [];
    for (const vName of ['.venv', 'venv']) {
      const vDir = path.join(cwd, vName);
      const binDir = path.join(vDir, process.platform === 'win32' ? 'Scripts' : 'bin');
      if (fs.existsSync(binDir)) { extraBins.push(binDir); env.VIRTUAL_ENV = vDir; break; }
    }
    const nmBin = path.join(cwd, 'node_modules', '.bin');
    if (fs.existsSync(nmBin)) extraBins.push(nmBin);
    const localBin = path.join(os.homedir(), '.local', 'bin');
    if (fs.existsSync(localBin)) extraBins.push(localBin);
    if (extraBins.length > 0) env.PATH = `${extraBins.join(path.delimiter)}${path.delimiter}${env.PATH || ''}`;
    logInfo('Terminal', `Exec cmd="${command}" cwd="${cwd}" venv=${env.VIRTUAL_ENV || 'none'}`);
    const child = spawn(command, { cwd, shell: true, env });
    activeProcesses.set(callId, child);

    let out = '';
    let err = '';
    let pendingChunk = '';
    let flushTimer: ReturnType<typeof setTimeout> | null = null;
    let settled = false;
    let killedByTimeout = false;

    const flushChunk = () => {
      flushTimer = null;
      if (pendingChunk && onChunk) {
        onChunk(pendingChunk.slice(-4096));
        pendingChunk = '';
      }
    };

    const timer = setTimeout(() => {
      killedByTimeout = true;
      killTerminalProcess(callId);
    }, timeoutMs);

    const append = (buf: Buffer, isErr: boolean) => {
      const text = buf.toString('utf8');
      if (isErr) err = (err + text).slice(-32768);
      else out = (out + text).slice(-32768);
      if (onChunk) {
        pendingChunk = (pendingChunk + text).slice(-4096);
        if (!flushTimer) flushTimer = setTimeout(flushChunk, 120);
      }
    };

    child.stdout?.on('data', (d: Buffer) => append(d, false));
    child.stderr?.on('data', (d: Buffer) => append(d, true));

    const finish = (code: number | null, signal: NodeJS.Signals | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (flushTimer) { clearTimeout(flushTimer); flushTimer = null; }
      flushChunk();
      activeProcesses.delete(callId);

      const combined = [out, err].filter(Boolean).join('\n--- stderr ---\n').trim();
      const body = (combined || '(command exited with no output)').slice(0, 12000);
      lastTerminalOutput = `$ ${command}\n${body}`.slice(0, 12000);

      if (killedByTimeout) { logWarn('Terminal', `Timeout cmd="${command}"`); resolve(`Tool error: Command timed out after ${Math.round(timeoutMs / 1000)}s.\n${body}`); }
      else if (signal) resolve(`Tool error: Command terminated (${signal}).\n${body}`);
      else if (code && code !== 0) { logWarn('Terminal', `Exit ${code} cmd="${command}"`); resolve(`Tool error: Command failed (exit ${code}): ${command}\n${body}`); }
      else resolve(body);
    };

    child.on('error', (e) => { err += e.message; finish(1, null); });
    child.on('close', finish);
  });
}
