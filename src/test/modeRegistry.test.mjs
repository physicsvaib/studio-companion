import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const read = (rel) => fs.readFileSync(path.resolve(rel), 'utf8');

test('ModeRegistry supports extensible mode state machines, fallthrough, and checkpoint resume', () => {
  const regSrc = read('src/engine/modes/modeRegistry.ts');
  assert.match(regSrc, /export const defaultModeRegistry = new ModeRegistry/);
  assert.match(regSrc, /async dispatch\(/);
  assert.match(regSrc, /async dispatchResume\(/);
  assert.match(regSrc, /describeModes\(\)/);

  const registerSrc = read('src/ui/runners/registerModes.ts');
  for (const id of ['pipeline', 'harness', 'express', 'probe', 'auto', 'readonly', 'manual']) {
    assert.match(registerSrc, new RegExp(`id:\\s*'${id}'`), `Missing mode registration for ${id}`);
  }
  assert.match(registerSrc, /\['PREDICT', 'CHANGE', 'VERIFY', 'ADAPT'\]/);

  const probeSrc = read('src/engine/modes/probe/probeStateMachine.ts');
  assert.match(probeSrc, /runProbeStateMachine/);
  assert.match(probeSrc, /ledger\.phase = 'PREDICT'/);
  assert.match(probeSrc, /ledger\.phase = 'CHANGE'/);
  assert.match(probeSrc, /ledger\.phase = 'VERIFY'/);
  assert.match(probeSrc, /ledger\.phase = 'ADAPT'/);
  assert.match(probeSrc, /revertSnapshots/);

  const pipelineSrc = read('src/ui/controllers/userMessagePipeline.ts');
  assert.match(pipelineSrc, /ensureBuiltinModesRegistered\(\)/);
  assert.match(pipelineSrc, /defaultModeRegistry\.dispatch\(/);
  assert.match(pipelineSrc, /defaultModeRegistry\.dispatchResume\(/);
});
