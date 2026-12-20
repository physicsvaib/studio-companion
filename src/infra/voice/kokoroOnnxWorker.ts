import { ChildProcess, spawn } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { logError, logInfo } from '../../core/logging/logger';

interface PendingJob { resolve: (u: string) => void; reject: (e: Error) => void; outFile: string; timer: NodeJS.Timeout; }

const WORKER_SCRIPT = [
  'import sys, json, soundfile as sf',
  'from kokoro_onnx import Kokoro',
  'k = Kokoro(sys.argv[1], sys.argv[2])',
  'sys.stdout.write(json.dumps({"ready": True}) + "\\n"); sys.stdout.flush()',
  'for line in sys.stdin:',
  '  req = json.loads(line)',
  '  try:',
  '    a, sr = k.create(req["text"], voice=req["voice"], speed=float(req["speed"]), lang="en-us")',
  '    sf.write(req["out"], a, sr)',
  '    sys.stdout.write(json.dumps({"id": req["id"], "ok": True}) + "\\n")',
  '  except Exception as e:',
  '    sys.stdout.write(json.dumps({"id": req["id"], "ok": False, "err": str(e)}) + "\\n")',
  '  sys.stdout.flush()',
].join('\n');

let worker: ChildProcess | null = null;
let workerKey = '';
let stdoutBuf = '';
let seq = 0;
let workerReady = false;
const pending = new Map<number, PendingJob>();

function rmSafe(f: string): void { try { fs.rmSync(f, { force: true }); } catch (e) { void e; } }

function failAll(msg: string): void {
  for (const job of pending.values()) { clearTimeout(job.timer); rmSafe(job.outFile); job.reject(new Error(msg)); }
  pending.clear();
}

function handleLine(line: string): void {
  if (!line.trim()) return;
  let msg: Record<string, unknown>;
  try { msg = JSON.parse(line) as Record<string, unknown>; } catch { logInfo('TTS:ONNX', `stdout: ${line}`); return; }
  if (msg.ready) { workerReady = true; logInfo('TTS:ONNX', 'warm worker ready'); return; }
  const id = Number(msg.id);
  const job = pending.get(id);
  if (!job) return;
  pending.delete(id);
  clearTimeout(job.timer);
  if (!msg.ok) { rmSafe(job.outFile); job.reject(new Error(String(msg.err || 'kokoro-onnx synthesis failed'))); return; }
  try {
    const data = fs.readFileSync(job.outFile);
    logInfo('TTS:ONNX', `WAV ready bytes=${data.length}`);
    job.resolve(`data:audio/wav;base64,${data.toString('base64')}`);
  } catch (err) {
    job.reject(err instanceof Error ? err : new Error(String(err)));
  } finally {
    rmSafe(job.outFile);
  }
}

function ensureWorker(py: string, modelPath: string, voicesPath: string): ChildProcess {
  const key = `${py}|${modelPath}|${voicesPath}`;
  if (worker && !worker.killed && workerKey === key) return worker;
  if (worker) { worker.kill(); worker = null; }
  workerKey = key;
  workerReady = false;
  stdoutBuf = '';
  logInfo('TTS:ONNX', `starting warm worker py=${py} model=${modelPath}`);
  const proc = spawn(py, ['-u', '-c', WORKER_SCRIPT, modelPath, voicesPath], { stdio: ['pipe', 'pipe', 'pipe'] });
  proc.stdout.on('data', (chunk) => {
    stdoutBuf += chunk.toString();
    const lines = stdoutBuf.split('\n');
    stdoutBuf = lines.pop() ?? '';
    for (const ln of lines) handleLine(ln);
  });
  proc.stderr.on('data', (chunk) => { const txt = chunk.toString().trim(); if (txt) logError('TTS:ONNX', `stderr: ${txt}`); });
  proc.on('exit', (code) => { logInfo('TTS:ONNX', `worker exited code=${code}`); if (worker === proc) { worker = null; workerReady = false; } failAll(`kokoro-onnx worker exited (code ${code})`); });
  proc.on('error', (err) => { logError('TTS:ONNX', `spawn error: ${err.message}`); if (worker === proc) { worker = null; workerReady = false; } failAll(err.message); });
  worker = proc;
  return proc;
}

export function synthOnnxWarm(text: string, opts: { pythonPath: string; modelPath: string; voicesPath: string; voice: string; speed: number }): Promise<string> {
  if (!opts.modelPath || !opts.voicesPath) return Promise.reject(new Error('Set studioCompanion.ttsModelPath and ttsVoicesPath for kokoro-onnx.'));
  const proc = ensureWorker(opts.pythonPath || 'python3', opts.modelPath, opts.voicesPath);
  const id = ++seq;
  const outFile = path.join(os.tmpdir(), `sc_kokoro_${Date.now()}_${id}.wav`);
  const timeoutMs = workerReady ? 45000 : 90000;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { pending.delete(id); rmSafe(outFile); reject(new Error(`kokoro-onnx timed out after ${timeoutMs / 1000}s`)); }, timeoutMs);
    pending.set(id, { resolve, reject, outFile, timer });
    proc.stdin.write(`${JSON.stringify({ id, text, voice: opts.voice, speed: opts.speed, out: outFile })}\n`);
  });
}
