import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

test('autoStateMachine uses autoVerify to skip FIX loops when test runner is missing (exit 127)', () => {
  const verifySrc = fs.readFileSync(path.join(root, 'src/engine/modes/auto/autoVerify.ts'), 'utf8');
  const asmSrc = fs.readFileSync(path.join(root, 'src/engine/modes/auto/autoStateMachine.ts'), 'utf8');
  const termSrc = fs.readFileSync(path.join(root, 'src/tools/terminalExec.ts'), 'utf8');

  assert.match(verifySrc, /isMissingRunnerOutput/);
  assert.match(verifySrc, /buildPytestFallbackCommand/);
  assert.match(verifySrc, /python3 -m pytest/);
  assert.match(asmSrc, /runAutoVerifyCommand/);
  assert.match(asmSrc, /if \(vr\.missingRunner\)/);
  assert.match(termSrc, /'\.local', 'bin'/);
});
