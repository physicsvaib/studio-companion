import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

test('kokoroTts supports both kokoro-http and kokoro-onnx with speech sanitization', () => {
  const src = read('src/infra/voice/kokoroTts.ts');
  assert.match(src, /export function sanitizeForSpeech/);
  assert.match(src, /export async function synthesizeKokoro/);
  assert.match(src, /audio\/speech/);
  assert.match(src, /kokoro-onnx/);
  const worker = read('src/infra/voice/kokoroOnnxWorker.ts');
  assert.match(worker, /kokoro_onnx/);
});

test('ttsController and webview ttsPlayer wire speaker toggle, speed control, and Peer Programming visibility', () => {
  const ctrl = read('src/ui/controllers/ttsController.ts');
  const player = read('webview-ui/ttsPlayer.ts');
  const html = read('src/ui/sidebar/webviewHtml.ts');
  const router = read('src/ui/sidebar/messageRouter.ts');
  const handlers = read('webview-ui/webviewHandlers.ts');
  assert.match(ctrl, /speakPeerText/);
  assert.match(ctrl, /ttsAudio/);
  assert.match(player, /playbackRate/);
  assert.match(player, /syncTtsControlsVisibility/);
  assert.doesNotMatch(player, /modeSelect\.value === 'udd'/);
  assert.match(html, /media-src[^;"]*data:/);
  assert.match(html, /id="ttsBtn"/);
  assert.match(html, /id="ttsSpeedSelect"/);
  assert.match(router, /case 'ttsToggle'/);
  assert.match(router, /case 'ttsSpeed'/);
  assert.match(handlers, /case 'ttsAudio'/);
});

test('package.json exposes Kokoro TTS settings under Voice category', () => {
  const pkg = JSON.parse(read('package.json'));
  const voice = pkg.contributes.configuration.find((c) => c.title.includes('Voice'));
  assert.ok(voice);
  for (const key of ['ttsProvider', 'ttsBaseUrl', 'ttsVoice', 'ttsSpeed', 'ttsModelPath', 'ttsVoicesPath']) {
    assert.ok(voice.properties[`studioCompanion.${key}`], `Missing setting: ${key}`);
  }
});
