import { spawn } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { logInfo } from '../core/logging/logger';
import { formatTerminalResult, getLastTerminalOutput, getTerminalTimeoutMs, killTerminalProcess, registerTerminalProcess, unregisterTerminalProcess } from './terminalProcessRegistry';

export { getLastTerminalOutput, getTerminalTimeoutMs, killTerminalProcess };

function buildTerminalEnv(cwd: string): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env };
  const extraBins: string[] = [];
  for (const vName of ['.venv', 'venv']) {
    const vDir = path.join(cwd, vName);
    const binDir = path.join(vDir, process.platform === 'win32' ? 'Scripts' : 'bin');
    if (fs.existsSync(binDir)) {
      extraBins.push(binDir);
      env.VIRTUAL_ENV = vDir;
      break;
    }
  }
  const nmBin = path.join(cwd, 'node_modules', '.bin');
  if (fs.existsSync(nmBin)) extraBins.push(nmBin);
  const localBin = path.join(os.homedir(), '.local', 'bin');
  if (fs.existsSync(localBin)) extraBins.push(localBin);
  if (extraBins.length > 0) env.PATH = `${extraBins.join(path.delimiter)}${path.delimiter}${env.PATH || ''}`;
  return env;
}

export function runStreamingTerminal(
  callId: string,
  command: string,
  cwd: string,
  onChunk?: (chunk: string) => void,
  timeoutMs = 45000,
): Promise<string> {
  return new Promise((resolve) => {
    const env = buildTerminalEnv(cwd);
    logInfo('Terminal', `Exec cmd="${command}" cwd="${cwd}" venv=${env.VIRTUAL_ENV || 'none'}`);
    const child = spawn(command, { cwd, shell: true, env, detached: process.platform !== 'win32', stdio: ['ignore', 'pipe', 'pipe'] });

    let out = '';
    let err = '';
    let pendingChunk = '';
    let flushTimer: ReturnType<typeof setTimeout> | null = null;
    let exitGraceTimer: ReturnType<typeof setTimeout> | null = null;
    let settled = false;
    let killedByTimeout = false;

    const flushChunk = () => {
      flushTimer = null;
      if (pendingChunk && onChunk) {
        onChunk(pendingChunk.slice(-4096));
        pendingChunk = '';
      }
    };

    const finish = (code: number | null, signal: NodeJS.Signals | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (exitGraceTimer) { clearTimeout(exitGraceTimer); exitGraceTimer = null; }
      if (flushTimer) { clearTimeout(flushTimer); flushTimer = null; }
      flushChunk();
      unregisterTerminalProcess(callId);
      resolve(formatTerminalResult(command, out, err, killedByTimeout, timeoutMs, signal, code));
    };

    registerTerminalProcess(callId, child, () => finish(null, 'SIGTERM'));
    const timer = setTimeout(() => { killedByTimeout = true; killTerminalProcess(callId); }, timeoutMs);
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
    child.on('error', (e) => { err += e.message; finish(1, null); });
    child.once('exit', (code, signal) => {
      if (!exitGraceTimer) exitGraceTimer = setTimeout(() => finish(code, signal), 250);
    });
    child.on('close', finish);
  });
}
