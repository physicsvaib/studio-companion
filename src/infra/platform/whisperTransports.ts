import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { SttConfig, execFileAsync, resolveBinaryPath } from '../../core/config/sttConfig';

export async function transcribeViaHttp(wavPath: string, cfg: SttConfig): Promise<string> {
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

export async function transcribeViaWhisperCli(
  wavPath: string,
  cfg: SttConfig,
  onNoBinary: () => Promise<string>,
): Promise<string> {
  const candidates = [cfg.whisperBinary, 'whisper-cli', 'whisper-cpp', 'faster-whisper', 'whisper-ctranslate2', 'whisper'].filter(Boolean);
  let binary = '';
  for (const c of candidates) {
    const resolved = await resolveBinaryPath(c);
    if (resolved) { binary = resolved; break; }
  }
  if (!binary) return onNoBinary();

  const baseBin = path.basename(binary);
  if (baseBin === 'whisper' || baseBin === 'faster-whisper' || baseBin === 'whisper-ctranslate2') {
    await execFileAsync(binary, [wavPath, '--model', cfg.whisperModelPath || 'base', '--language', cfg.language || 'en', '--output_format', 'txt', '--output_dir', path.dirname(wavPath)], { timeout: 180000 });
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
  const { stdout } = await execFileAsync(binary, args, { timeout: 180000 });
  return stdout.trim();
}
