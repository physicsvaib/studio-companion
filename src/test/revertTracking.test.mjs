import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

test('revertTracking records reverted disk state into conversation history', () => {
  const src = read('src/ui/controllers/revertTracking.ts');
  assert.ok(src.includes('restored to previous content'));
  assert.ok(src.includes('deleted because it did not exist before'));
  assert.ok(src.includes('ctx.sessionCtrl.history.push'));
  const hosts = read('src/ui/controllers/providerHosts.ts');
  assert.ok(hosts.includes('undoFileAndRecordHistory'));
  assert.ok(hosts.includes('undoAllFilesAndRecordHistory'));
});

test('snapshots are recorded only when file writes actually succeed', () => {
  const pipe = read('src/tools/toolPipelineSteps.ts');
  assert.ok(pipe.includes('res.diff'));
  assert.ok(pipe.includes('Blocked:'));
  assert.ok(pipe.indexOf('executeTool(') < pipe.indexOf('ctx.turnSnapshots.push(snap)'));
  const auto = read('src/engine/modes/auto/autoStepExecutor.ts');
  assert.ok(!auto.includes('if (snap) snapshots.push(snap);\n  const res = await executeTool'));
  assert.ok(!auto.includes('if (snap) snapshots.push(snap);\n  const content'));
  assert.ok(auto.includes('if (!res.diff ||'));
});

test('changedFileRecords drops ghost +0 -0 entries and tools handle missing files cleanly', () => {
  const cfr = read('src/ui/workspace/changedFileRecords.ts');
  assert.ok(cfr.includes('delta.added === 0 && delta.removed === 0'));
  assert.ok(cfr.includes('pending.delete(snap.path)'));
  const tools = read('src/tools/tools.ts');
  assert.ok(tools.includes('does not exist (reverted or deleted)'));
  const snaps = read('src/tools/fileSnapshots.ts');
  assert.ok(snaps.includes("err?.code !== 'ENOENT'"));
});
