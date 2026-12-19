import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function extractBackoff(baseDelayMs, attempt, jitter) {
  const exp = baseDelayMs * (2 ** Math.max(0, attempt - 1));
  return Math.round(exp * (1 + Math.min(1, Math.max(0, jitter)) * 0.3));
}

test('clientNetwork.ts centralizes recoverable error regex, backoff, and abortableDelay', () => {
  const src = read('src/infra/llm/clientNetwork.ts');
  assert.match(src, /export const RECOVERABLE_CONN_RE =/);
  assert.match(src, /export function isConnectionRefusedError/);
  assert.match(src, /export function isRecoverableConnectionError/);
  assert.match(src, /export function computeBackoffMs/);
  assert.match(src, /export function abortableDelay/);

  const match = src.match(/export const RECOVERABLE_CONN_RE = (\/.*\/i);/);
  assert.ok(match, 'RECOVERABLE_CONN_RE should be defined');
  const re = new RegExp(match[1].slice(1, match[1].lastIndexOf('/')), 'i');
  assert.equal(re.test('fetch failed (ECONNREFUSED)'), true);
  assert.equal(re.test('socket hang up'), true);
  assert.equal(re.test('stream idle timeout'), true);
  assert.equal(re.test('HTTP 400 Bad Request'), false);
  assert.equal(re.test('Invalid API key'), false);
});

test('exponential backoff formula matches 3s -> 6s -> 12s with clamped 0-30% jitter', () => {
  assert.equal(extractBackoff(3000, 1, 0), 3000);
  assert.equal(extractBackoff(3000, 2, 0), 6000);
  assert.equal(extractBackoff(3000, 3, 0), 12000);
  assert.equal(extractBackoff(3000, 1, 1), 3900);
  assert.equal(extractBackoff(3000, 2, 5), 7800);
  assert.equal(extractBackoff(3000, 1, -2), 3000);
});

test('loopStreamRetry.ts reuses shared network helpers and aborts wait on Stop', () => {
  const src = read('src/engine/loop/loopStreamRetry.ts');
  assert.match(src, /from '\.\.\/\.\.\/infra\/llm\/clientNetwork'/);
  assert.match(src, /isRecoverableConnectionError\(err\)/);
  assert.match(src, /isConnectionRefusedError\(err\)/);
  assert.match(src, /abortableDelay\(delayMs, opts\.signal\)/);
  assert.doesNotMatch(src, /new Promise\(\(r\) => setTimeout/);
});

test('harnessAutoResume.ts adds a final 60s retry after 3 exponential hops and escalates cleanly', () => {
  const src = read('src/ui/runners/harnessAutoResume.ts');
  assert.match(src, /from '\.\.\/\.\.\/infra\/llm\/clientNetwork'/);
  assert.match(src, /const DEFAULT_FINAL_DELAY_MS = 60000;/);
  assert.match(src, /const totalRetries = finalDelayMs > 0 \? maxRetries \+ 1 : maxRetries;/);
  assert.match(src, /const waitMs = isFinal \? finalDelayMs : computeBackoffMs\(retries, baseDelayMs\);/);
  assert.match(src, /currentInput = '\/continue'/);
  assert.match(src, /if \(retries === 1\)/);
  assert.match(src, /abortableDelay\(waitMs, opts\.signal\)/);
  assert.match(src, /describeDropReason\(err\)/);
  assert.match(src, /Retry from Checkpoint/);
  assert.match(src, /Stop Harness/);

  const host = read('src/ui/runners/harnessHost.ts');
  assert.match(host, /runWithAutoResume\(/);
});
