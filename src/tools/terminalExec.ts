import { ChildProcess, spawn } from 'child_process';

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
    const child = spawn(command, { cwd, shell: true, env: process.env });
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

      if (killedByTimeout) resolve(`Tool error: Command timed out after ${Math.round(timeoutMs / 1000)}s.\n${body}`);
      else if (signal) resolve(`Tool error: Command terminated (${signal}).\n${body}`);
      else if (code && code !== 0) resolve(`Tool error: Command failed (exit ${code}): ${command}\n${body}`);
      else resolve(body);
    };

    child.on('error', (e) => { err += e.message; finish(1, null); });
    child.on('close', finish);
  });
}
