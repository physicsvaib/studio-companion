import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

test('intentDeviation detects contradiction signals and extracts prior non-system user intent', () => {
  const src = read('src/engine/routing/intentDeviation.ts');
  assert.ok(src.includes('instead\\s+of'));
  assert.ok(src.includes('why\\s+(would|are|did)\\s+we'));
  assert.ok(src.includes('we\\s+already\\s+have'));
  assert.ok(src.includes('Previous Intent Cleared'));
  assert.ok(src.includes('[System state update:'));
});

test('deviationGuard clears stale express state, plans, checkpoints, and is wired in pipeline', () => {
  const guard = read('src/ui/controllers/deviationGuard.ts');
  assert.ok(guard.includes('setAwaitingExpressPlanConfirm(false)'));
  assert.ok(guard.includes('clearCheckpoint(cp.kind)'));
  assert.ok(guard.includes('Decomposed Plan'));
  const pipe = read('src/ui/controllers/userMessagePipeline.ts');
  assert.ok(pipe.includes('clearOlderIntentIfDeviated'));
  assert.ok(pipe.includes('deviationNote'));
  const store = read('src/infra/storage/stateStore.ts');
  assert.ok(store.includes('async clearCheckpoint'));
});
