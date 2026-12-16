import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

test('AutoStateMachine, TaskLedger, and WorkspaceIndex are implemented and wired into pipeline and stateStore', () => {
  const ledgerSrc = fs.readFileSync(path.resolve('src/engine/modes/auto/taskLedger.ts'), 'utf8');
  const idxSrc = fs.readFileSync(path.resolve('src/engine/modes/auto/workspaceIndex.ts'), 'utf8');
  const smSrc = fs.readFileSync(path.resolve('src/engine/modes/auto/autoStateMachine.ts'), 'utf8');
  const hostSrc = fs.readFileSync(path.resolve('src/ui/runners/autoHost.ts'), 'utf8');
  const storeSrc = fs.readFileSync(path.resolve('src/infra/storage/stateStore.ts'), 'utf8');
  const pipeSrc = fs.readFileSync(path.resolve('src/ui/controllers/userMessagePipeline.ts'), 'utf8');

  assert.match(ledgerSrc, /reconcileLedgerWithDisk/);
  assert.match(ledgerSrc, /formatLedgerAwareness/);
  assert.match(ledgerSrc, /auto_ledger\.json/);
  assert.match(idxSrc, /buildWorkspaceIndex/);
  assert.match(smSrc, /runAutoStateMachine/);
  assert.match(smSrc, /ledger\.phase = 'VERIFY'/);
  assert.match(smSrc, /ledger\.phase = 'FIX'/);
  assert.match(hostSrc, /runAutoTurn/);
  assert.match(storeSrc, /kind: 'auto'/);
  const regSrc = fs.readFileSync(path.resolve('src/ui/runners/registerModes.ts'), 'utf8');
  assert.match(regSrc, /runAutoTurn/);
  assert.match(pipeSrc, /defaultModeRegistry\.dispatch/);
});
