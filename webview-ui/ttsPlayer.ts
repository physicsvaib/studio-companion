import type { WebviewUiRefs } from './webviewTypes';

const queue: string[] = [];
let current: HTMLAudioElement | null = null;
let audioEl: HTMLAudioElement | null = null;
let unlocked = false;
let currentRate = 1.0;
let ttsEnabled = true;
let onTtsError: ((msg: string) => void) | null = null;
let onTtsLog: ((event: string, detail: string) => void) | null = null;

const SILENT_WAV = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

function getAudio(): HTMLAudioElement { if (!audioEl) audioEl = new Audio(); return audioEl; }
export function setTtsLogger(fn: (event: string, detail: string) => void): void { onTtsLog = fn; }
function emitLog(event: string, detail: string): void { if (onTtsLog) onTtsLog(event, detail); }
function reportError(msg: string): void { emitLog('error', msg); if (onTtsError) onTtsError(msg); }

export function unlockTtsAudio(): void {
  if (unlocked) return;
  unlocked = true;
  const el = getAudio();
  el.src = SILENT_WAV;
  el.volume = 0;
  void el.play().then(() => { el.pause(); el.volume = 1; emitLog('unlocked', 'ok'); }).catch(() => { unlocked = false; el.volume = 1; });
}

function playNext(): void {
  if (current || !queue.length || !ttsEnabled) return;
  const nextUrl = queue.shift();
  if (!nextUrl) return;
  const audio = getAudio();
  audio.pause();
  audio.volume = 1;
  audio.src = nextUrl;
  audio.playbackRate = currentRate;
  current = audio;
  emitLog('playStart', `rate=${currentRate} len=${nextUrl.length} unlocked=${unlocked}`);
  audio.onended = () => { emitLog('playEnded', `queue=${queue.length}`); current = null; playNext(); };
  audio.onerror = () => {
    const code = audio.error?.code ?? 'unknown';
    const detail = audio.error?.message || 'unsupported audio or blocked by CSP';
    current = null;
    reportError(`TTS audio error (code ${code}): ${detail}`);
    playNext();
  };
  void audio.play().catch((err) => {
    current = null;
    reportError(`TTS playback blocked: ${err instanceof Error ? err.message : String(err)}`);
    playNext();
  });
}

export function enqueueTtsAudio(dataUrl: string, speed?: number, errorCb?: (msg: string) => void): void {
  if (errorCb) onTtsError = errorCb;
  emitLog('enqueue', `enabled=${ttsEnabled} len=${dataUrl.length} speed=${speed ?? 'same'} queue=${queue.length}`);
  if (!ttsEnabled || !dataUrl) return;
  if (typeof speed === 'number' && Number.isFinite(speed)) currentRate = speed;
  queue.push(dataUrl);
  playNext();
}

export function stopTtsPlayback(): void {
  queue.length = 0;
  if (current) { current.pause(); current = null; }
}

export function setTtsPlaybackRate(rate: number): void {
  if (!Number.isFinite(rate)) return;
  currentRate = Math.min(3, Math.max(0.5, rate));
  if (current) current.playbackRate = currentRate;
}

export function applyTtsState(refs: WebviewUiRefs, enabled: boolean, speed?: number): void {
  ttsEnabled = enabled;
  emitLog('state', `enabled=${enabled} speed=${speed ?? currentRate}`);
  refs.ttsBtn.textContent = enabled ? '🔊' : '🔇';
  refs.ttsBtn.title = enabled ? 'Peer Programming voice ON (click to mute)' : 'Peer Programming voice OFF (click to speak)';
  refs.ttsBtn.classList.toggle('active', enabled);
  if (typeof speed === 'number' && Number.isFinite(speed)) { currentRate = speed; refs.ttsSpeedSelect.value = String(speed); }
  if (!enabled) stopTtsPlayback();
}

export function syncTtsControlsVisibility(refs: WebviewUiRefs): void {
  const show = refs.modeSelect.value === 'udd';
  refs.ttsBtn.classList.toggle('hidden', !show);
  refs.ttsStopBtn.classList.toggle('hidden', !show);
  refs.ttsSpeedSelect.classList.toggle('hidden', !show);
  if (!show) stopTtsPlayback();
}
