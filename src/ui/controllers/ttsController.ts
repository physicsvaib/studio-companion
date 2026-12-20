import * as vscode from 'vscode';
import { logError, logInfo } from '../../core/logging/logger';
import { KokoroConfig, KokoroProvider, synthesizeKokoro } from '../../infra/voice/kokoroTts';
import { hasNativePlayer, playWavNative, stopNativeAudio } from '../../infra/voice/nativeAudioPlayer';

let enabled = true;
let speedOverride: number | null = null;
let lastWarnAt = 0;
let synthChain: Promise<void> = Promise.resolve();
let synthEpoch = 0;

function readKokoroConfig(): KokoroConfig {
  const cfg = vscode.workspace.getConfiguration('studioCompanion');
  const provider = (cfg.get<string>('ttsProvider') || 'kokoro-http') as KokoroProvider;
  const speed = speedOverride ?? Number(cfg.get<number>('ttsSpeed') ?? 1.0);
  return {
    provider: provider === 'kokoro-onnx' ? 'kokoro-onnx' : 'kokoro-http',
    baseUrl: cfg.get<string>('ttsBaseUrl') || 'http://localhost:8880/v1',
    voice: cfg.get<string>('ttsVoice') || 'af_bella',
    speed: Number.isFinite(speed) ? Math.min(3, Math.max(0.5, speed)) : 1.0,
    modelPath: cfg.get<string>('ttsModelPath') || '',
    voicesPath: cfg.get<string>('ttsVoicesPath') || '',
    pythonPath: cfg.get<string>('ttsPythonPath') || 'python3',
  };
}

export function isTtsEnabled(): boolean {
  return enabled;
}

export function setTtsEnabled(next: boolean, post: (msg: unknown) => void): void {
  enabled = next;
  const cfg = readKokoroConfig();
  logInfo('TTS', `toggle enabled=${enabled} provider=${cfg.provider} voice=${cfg.voice} speed=${cfg.speed} model=${cfg.modelPath || 'unset'} voices=${cfg.voicesPath || 'unset'} py=${cfg.pythonPath}`);
  if (!enabled) { synthEpoch += 1; stopNativeAudio(); post({ type: 'ttsStop' }); }
  post({ type: 'ttsState', enabled, speed: cfg.speed });
  if (enabled) speakPeerText('Voice enabled.', post);
}

export function setTtsSpeed(next: number, post: (msg: unknown) => void): void {
  speedOverride = Number.isFinite(next) ? Math.min(3, Math.max(0.5, next)) : 1.0;
  logInfo('TTS', `speed=${speedOverride} enabled=${enabled}`);
  post({ type: 'ttsState', enabled, speed: speedOverride });
}

export function stopTts(post: (msg: unknown) => void): void {
  synthEpoch += 1;
  stopNativeAudio();
  post({ type: 'ttsStop' });
}

export function speakPeerText(text: string, post: (msg: unknown) => void): void {
  if (!enabled || !text.trim()) {
    logInfo('TTS', `skip speak enabled=${enabled} empty=${!text.trim()}`);
    return;
  }
  const cfg = readKokoroConfig();
  const t0 = Date.now();
  const preview = text.replace(/\s+/g, ' ').trim().slice(0, 60);
  logInfo('TTS', `speak start provider=${cfg.provider} chars=${text.length} speed=${cfg.speed} preview="${preview}"`);
  const epoch = synthEpoch;
  const useNative = hasNativePlayer();
  synthChain = synthChain.then(() => (epoch !== synthEpoch || !enabled) ? null : synthesizeKokoro(text, { ...cfg, speed: 1.0 }))
    .then((dataUrl) => {
      const ms = Date.now() - t0;
      if (!dataUrl || !enabled || epoch !== synthEpoch) { logInfo('TTS', `speak dropped ms=${ms} hasAudio=${Boolean(dataUrl)} enabled=${enabled}`); return; }
      if (useNative && playWavNative(dataUrl, cfg.speed)) { logInfo('TTS', `played native ms=${ms} speed=${cfg.speed}`); return; }
      logInfo('TTS', `posting ttsAudio ms=${ms} dataUrlLen=${dataUrl.length} speed=${cfg.speed}`);
      post({ type: 'ttsAudio', dataUrl, speed: cfg.speed });
    })
    .catch((err) => {
      const msg = err instanceof Error ? err.message : String(err);
      logError('TTS', `speak failed ms=${Date.now() - t0}: ${msg}`);
      const now = Date.now();
      if (now - lastWarnAt < 15000) return;
      lastWarnAt = now;
      const hint = cfg.provider === 'kokoro-onnx'
        ? `Check ttsModelPath, ttsVoicesPath, and kokoro-onnx/soundfile in ${cfg.pythonPath}.`
        : `Start Kokoro-FastAPI on ${cfg.baseUrl} or switch ttsProvider to kokoro-onnx.`;
      post({ type: 'warn', message: `Kokoro voice offline (${msg}). ${hint}` });
    });
}
