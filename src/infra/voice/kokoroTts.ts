import { logInfo } from '../../core/logging/logger';
import { synthOnnxWarm } from './kokoroOnnxWorker';
import { normalizeForSpeech } from './speechNormalizer';

export type KokoroProvider = 'kokoro-http' | 'kokoro-onnx';

export interface KokoroConfig {
  provider: KokoroProvider;
  baseUrl: string;
  voice: string;
  speed: number;
  modelPath: string;
  voicesPath: string;
  pythonPath: string;
}

export function sanitizeForSpeech(text: string): string {
  return normalizeForSpeech(text);
}

async function synthHttp(text: string, cfg: KokoroConfig): Promise<string> {
  const endpoint = `${cfg.baseUrl.replace(/\/+$/, '')}/audio/speech`;
  logInfo('TTS:HTTP', `POST ${endpoint} voice=${cfg.voice} chars=${text.length}`);
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer not-needed' },
    body: JSON.stringify({ model: 'kokoro', input: text, voice: cfg.voice, speed: cfg.speed, response_format: 'wav' }),
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`Kokoro HTTP ${res.status} at ${endpoint}`);
  const buf = Buffer.from(await res.arrayBuffer());
  logInfo('TTS:HTTP', `WAV ready bytes=${buf.length}`);
  return `data:audio/wav;base64,${buf.toString('base64')}`;
}

export async function synthesizeKokoro(rawText: string, cfg: KokoroConfig): Promise<string | null> {
  const clean = sanitizeForSpeech(rawText);
  if (!clean) return null;
  if (cfg.provider === 'kokoro-onnx') return synthOnnxWarm(clean, cfg);
  return synthHttp(clean, cfg);
}
