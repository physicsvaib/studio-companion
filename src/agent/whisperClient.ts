import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { logWarn } from '../logger';
import { SttConfig, ensureSttConfig, execFileAsync, readSttConfig, resolveBinaryPath } from './sttConfig';

async function transcribeViaHttp(wavPath: string, cfg: SttConfig): Promise<string> {
  const bytes = fs.readFileSync(wavPath);
  const form = new FormData();
  form.append('file', new Blob([bytes], { type: 'audio/wav' }), path.basename(wavPath));
  form.append('model', cfg.httpModel || 'whisper-1');
  if (cfg.language) form.append('language', cfg.language);

  const headers: Record<string, string> = {};
  if (cfg.httpApiKey) headers['Authorization'] = `Bearer ${cfg.httpApiKey}`;

  const res = await fetch(cfg.httpEndpoint, { method: 'POST', headers, body: form });
  if (!res.ok) throw new Error(`STT HTTP ${res.status} from ${cfg.httpEndpoint}: ${(await res.text().catch(() => '')).slice(0, 200)}`);
  const json = (await res.json()) as { text?: string };
  return (json.text || '').trim();
}

async function runPythonWhisperFallback(wavPath: string, cfg: SttConfig): Promise<string> {
  const py = await resolveBinaryPath('python3');
  if (!py) throw new Error('No python3');
  try {
    await execFileAsync(py, ['-c', 'import faster_whisper'], { timeout: 5000 });
    const script = [
      'import sys, faster_whisper',
      'm = faster_whisper.WhisperModel(sys.argv[2], device="cpu", compute_type="int8")',
      'segs, _ = m.transcribe(sys.argv[1], language=sys.argv[3] or None)',
      'print(" ".join(s.text.strip() for s in segs).strip())',
    ].join('; ');
    const { stdout } = await execFileAsync(py, ['-c', script, wavPath, cfg.whisperModelPath || 'base', cfg.language || 'en'], { timeout: 60000 });
    return stdout.trim();
  } catch {
    await execFileAsync(py, ['-c', 'import whisper'], { timeout: 5000 });
    await execFileAsync(py, ['-m', 'whisper', wavPath, '--model', cfg.whisperModelPath || 'base', '--language', cfg.language || 'en', '--output_format', 'txt', '--output_dir', path.dirname(wavPath)], { timeout: 60000 });
    const txtPath = wavPath.replace(/\.wav$/i, '.txt');
    try { return fs.existsSync(txtPath) ? fs.readFileSync(txtPath, 'utf8').trim() : ''; }
    finally { if (fs.existsSync(txtPath)) fs.unlinkSync(txtPath); }
  }
}

async function transcribeViaWhisperCli(wavPath: string, cfg: SttConfig): Promise<string> {
  const candidates = [cfg.whisperBinary, 'whisper-cli', 'whisper-cpp', 'faster-whisper', 'whisper-ctranslate2', 'whisper'].filter(Boolean);
  let binary = '';
  for (const c of candidates) {
    const resolved = await resolveBinaryPath(c);
    if (resolved) { binary = resolved; break; }
  }
  if (!binary) return runPythonWhisperFallback(wavPath, cfg);

  const baseBin = path.basename(binary);
  if (baseBin === 'whisper' || baseBin === 'faster-whisper' || baseBin === 'whisper-ctranslate2') {
    await execFileAsync(binary, [wavPath, '--model', cfg.whisperModelPath || 'base', '--language', cfg.language || 'en', '--output_format', 'txt', '--output_dir', path.dirname(wavPath)], { timeout: 60000 });
    const txtPath = wavPath.replace(/\.wav$/i, '.txt');
    try { return fs.existsSync(txtPath) ? fs.readFileSync(txtPath, 'utf8').trim() : ''; }
    finally { if (fs.existsSync(txtPath)) fs.unlinkSync(txtPath); }
  }

  let modelPath = cfg.whisperModelPath;
  if (!modelPath) {
    const home = os.homedir();
    for (const d of [path.join(home, '.local', 'share', 'whisper.cpp'), path.join(home, '.cache', 'whisper'), path.join(home, 'models')]) {
      if (!fs.existsSync(d)) continue;
      const found = fs.readdirSync(d).find((f) => /^ggml-.*\.bin$/i.test(f));
      if (found) { modelPath = path.join(d, found); break; }
    }
  }
  const args = ['-f', wavPath, '-nt', '-l', cfg.language || 'en'];
  if (modelPath) args.push('-m', modelPath);
  const { stdout } = await execFileAsync(binary, args, { timeout: 60000 });
  return stdout.trim();
}

export async function transcribeWavFile(wavPath: string): Promise<string> {
  const cfg = await readSttConfig();
  if (cfg.provider === 'http' || (cfg.provider === 'auto' && cfg.httpEndpoint)) {
    if (!cfg.httpEndpoint) throw new Error('STT provider is set to "http" but httpEndpoint is empty in .studio_companion/config/stt_config.json.');
    return transcribeViaHttp(wavPath, cfg);
  }
  try {
    return await transcribeViaWhisperCli(wavPath, cfg);
  } catch (cliErr) {
    logWarn('STT', 'Local whisper CLI unavailable or failed', cliErr);
    await ensureSttConfig();
    throw new Error('No free local Whisper STT found. Install `whisper-cli` (whisper.cpp) or `pip install faster-whisper` / `openai-whisper`, OR point `httpEndpoint` to a local Whisper server in .studio_companion/config/stt_config.json.');
  }
}
