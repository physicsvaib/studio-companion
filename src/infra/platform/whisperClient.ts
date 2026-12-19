import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { getRuntimeHost } from '../../core/host/runtimeHost';
import { logWarn } from '../../core/logging/logger';
import { SttConfig, ensureSttConfig, execFileAsync, readSttConfig, resolveBinaryPath } from '../../core/config/sttConfig';
import { transcribeViaHttp, transcribeViaWhisperCli } from './whisperTransports';

export function formatWhisperExecError(err: unknown, pyPath?: string): string {
  const e = err as { message?: string; stderr?: string; killed?: boolean; signal?: string };
  if (e?.killed || e?.signal === 'SIGTERM') return 'Whisper transcription timed out.';
  const stderr = typeof e?.stderr === 'string' ? e.stderr.trim() : '';
  const tail = stderr
    ? stderr.split(/\r?\n/).filter((l) => l.trim()).slice(-6).join(' | ').slice(-400)
    : (() => {
        const msg = err instanceof Error ? err.message : String(err);
        const lines = msg.split(/\r?\n/).filter((l) => l.trim() && !l.startsWith('Command failed:'));
        return (lines.length ? lines.slice(-4).join(' | ') : msg).slice(-400);
      })();
  const missing = tail.match(/ModuleNotFoundError:\s*No module named ['"]([^'"]+)['"]/);
  if (missing) return `${tail} — Fix: ${pyPath || 'python3'} -m pip install --user ${missing[1]} (or use a venv / pipx install faster-whisper).`;
  return tail;
}

async function resolvePythonCandidates(): Promise<string[]> {
  const seen = new Set<string>();
  const out: string[] = [];
  const add = (p?: string | null) => { if (p && !seen.has(p) && fs.existsSync(p)) { seen.add(p); out.push(p); } };
  const pySub = process.platform === 'win32' ? ['Scripts', 'python.exe'] : ['bin', 'python'];
  if (process.env.VIRTUAL_ENV) add(path.join(process.env.VIRTUAL_ENV, ...pySub));
  const root = getRuntimeHost().getWorkspaceRoot();
  if (root) { add(path.join(root, '.venv', ...pySub)); add(path.join(root, 'venv', ...pySub)); }
  const home = os.homedir();
  add(path.join(home, '.local', 'pipx', 'venvs', 'faster-whisper', ...pySub));
  add(path.join(home, '.local', 'pipx', 'venvs', 'openai-whisper', ...pySub));
  add(await resolveBinaryPath('python3'));
  add(await resolveBinaryPath('python'));
  return out;
}

async function tryPythonWhisper(py: string, wavPath: string, cfg: SttConfig): Promise<string> {
  const modelArg = cfg.whisperModelPath && !/\.bin$/i.test(cfg.whisperModelPath) ? cfg.whisperModelPath : 'base';
  let fasterErr: unknown = null;
  try {
    await execFileAsync(py, ['-c', 'import faster_whisper'], { timeout: 15000 });
    const script = [
      'import sys, wave, numpy as np, faster_whisper',
      'audio = sys.argv[1]',
      'try:',
      '  wf = wave.open(sys.argv[1], "rb")',
      '  raw = wf.readframes(wf.getnframes()); ch = wf.getnchannels(); wf.close()',
      '  a = np.frombuffer(raw[:len(raw) - (len(raw) % 2)], dtype=np.int16).astype(np.float32) / 32768.0',
      '  audio = a.reshape(-1, ch).mean(axis=1) if ch > 1 else a',
      'except Exception: pass',
      'm = faster_whisper.WhisperModel(sys.argv[2], device="cpu", compute_type="int8")',
      'segs, _ = m.transcribe(audio, language=sys.argv[3] or None)',
      'print(" ".join(s.text.strip() for s in segs).strip())',
    ].join('\n');
    const { stdout } = await execFileAsync(py, ['-c', script, wavPath, modelArg, cfg.language || 'en'], { timeout: 180000 });
    return stdout.trim();
  } catch (err) { fasterErr = err; }
  try {
    await execFileAsync(py, ['-c', 'import whisper'], { timeout: 15000 });
    await execFileAsync(py, ['-m', 'whisper', wavPath, '--model', modelArg, '--language', cfg.language || 'en', '--output_format', 'txt', '--output_dir', path.dirname(wavPath)], { timeout: 180000 });
    const txtPath = wavPath.replace(/\.wav$/i, '.txt');
    try { return fs.existsSync(txtPath) ? fs.readFileSync(txtPath, 'utf8').trim() : ''; } finally { if (fs.existsSync(txtPath)) fs.unlinkSync(txtPath); }
  } catch (whisperErr) {
    throw Object.assign(new Error(formatWhisperExecError(fasterErr || whisperErr, py)), { rawErr: fasterErr || whisperErr });
  }
}

async function runPythonWhisperFallback(wavPath: string, cfg: SttConfig): Promise<string> {
  const candidates = await resolvePythonCandidates();
  if (!candidates.length) throw new Error('No python3 found.');
  let lastErr: unknown = null;
  for (const py of candidates) {
    try { return await tryPythonWhisper(py, wavPath, cfg); } catch (err) { lastErr = err; }
  }
  throw lastErr instanceof Error ? lastErr : new Error(String(lastErr));
}

export async function transcribeWavFile(wavPath: string): Promise<string> {
  const cfg = await readSttConfig();
  if (cfg.provider === 'http' || (cfg.provider === 'auto' && cfg.httpEndpoint)) {
    if (!cfg.httpEndpoint) throw new Error('STT provider is set to "http" but httpEndpoint is empty in .studio_companion/config/stt_config.json.');
    return transcribeViaHttp(wavPath, cfg);
  }
  try {
    return await transcribeViaWhisperCli(wavPath, cfg, () => runPythonWhisperFallback(wavPath, cfg));
  } catch (cliErr) {
    logWarn('STT', 'Local whisper CLI unavailable or failed', cliErr);
    await ensureSttConfig();
    throw new Error(`Local Whisper STT failed: ${formatWhisperExecError(cliErr)}`);
  }
}
