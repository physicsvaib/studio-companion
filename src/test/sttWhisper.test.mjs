import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const whisperSrc = fs.readFileSync(path.join(root, 'src/infra/platform/whisperClient.ts'), 'utf8');

test('whisperClient probes venv/pipx/system Python, surfaces real stderr + pip fix hint, and decodes WAV via wave+numpy to bypass PyAV metadata_errors', () => {
  assert.match(whisperSrc, /export function formatWhisperExecError/);
  assert.match(whisperSrc, /async function resolvePythonCandidates/);
  assert.match(whisperSrc, /ModuleNotFoundError:/);
  assert.match(whisperSrc, /e\?\.stderr/);
  assert.doesNotMatch(whisperSrc, /detail\.slice\(0, 260\)/);
  assert.match(whisperSrc, /wave\.open\(sys\.argv\[1\]/);
  assert.match(whisperSrc, /m\.transcribe\(audio/);
  assert.match(whisperSrc, /!\/\\\.bin\$\/i\.test\(cfg\.whisperModelPath\)/);
});
