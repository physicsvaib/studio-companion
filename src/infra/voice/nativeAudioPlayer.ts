import { ChildProcess, execFileSync, spawn } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { logError, logInfo } from '../../core/logging/logger';

interface PlayItem { tmp: string; cmd: string; args: string[]; speed: number; }

const playQueue: PlayItem[] = [];
let currentProc: ChildProcess | null = null;
let currentFile = '';

function hasBin(bin: string): boolean {
  try { execFileSync(process.platform === 'win32' ? 'where' : 'which', [bin], { stdio: 'ignore' }); return true; } catch { return false; }
}

function buildAtempo(speed: number): string {
  const clamped = Math.min(3, Math.max(0.5, Number.isFinite(speed) ? speed : 1));
  return clamped <= 2 ? `atempo=${clamped.toFixed(2)}` : `atempo=2.0,atempo=${(clamped / 2).toFixed(2)}`;
}

function rmSafe(f: string): void {
  if (!f) return;
  try { fs.rmSync(f, { force: true }); } catch (e) { void e; }
}

function pumpQueue(): void {
  if (currentProc || playQueue.length === 0) return;
  const item = playQueue.shift()!;
  currentFile = item.tmp;
  logInfo('TTS:Native', `spawn ${item.cmd} speed=${item.speed} queue=${playQueue.length}`);
  const proc = spawn(item.cmd, item.args, { stdio: ['ignore', 'ignore', 'pipe'] });
  currentProc = proc;
  proc.stderr.on('data', (d) => { const t = d.toString().trim(); if (t) logError('TTS:Native', t); });
  const done = () => { if (currentProc === proc) { currentProc = null; currentFile = ''; } rmSafe(item.tmp); pumpQueue(); };
  proc.on('exit', (code) => { logInfo('TTS:Native', `${item.cmd} exited code=${code}`); done(); });
  proc.on('error', (err) => { logError('TTS:Native', `${item.cmd} error: ${err.message}`); done(); });
}

export function stopNativeAudio(): void {
  while (playQueue.length > 0) rmSafe(playQueue.shift()!.tmp);
  if (currentProc) { try { currentProc.kill(); } catch (e) { void e; } currentProc = null; }
  rmSafe(currentFile);
  currentFile = '';
}

export function hasNativePlayer(): boolean {
  return ['ffplay', 'pw-play', 'paplay', 'aplay', 'afplay'].some(hasBin);
}

export function playWavNative(dataUrl: string, speed: number): boolean {
  const b64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : '';
  if (!b64) return false;
  const tmp = path.join(os.tmpdir(), `sc_play_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.wav`);
  let cmd = '';
  let args: string[] = [];
  if (hasBin('ffplay')) { cmd = 'ffplay'; args = ['-nodisp', '-autoexit', '-loglevel', 'error', '-af', buildAtempo(speed), tmp]; }
  else if (hasBin('pw-play')) { cmd = 'pw-play'; args = [tmp]; }
  else if (hasBin('paplay')) { cmd = 'paplay'; args = [tmp]; }
  else if (hasBin('aplay')) { cmd = 'aplay'; args = ['-q', tmp]; }
  else if (hasBin('afplay')) { cmd = 'afplay'; args = ['-r', String(Math.min(3, Math.max(0.5, speed))), tmp]; }
  else return false;
  fs.writeFileSync(tmp, Buffer.from(b64, 'base64'));
  playQueue.push({ tmp, cmd, args, speed });
  pumpQueue();
  return true;
}
