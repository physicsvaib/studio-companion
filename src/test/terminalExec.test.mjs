import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

test('terminalExec spawns detached process group with ignored stdin and terminalProcessRegistry kills whole tree', () => {
  const execSrc = fs.readFileSync(path.join(root, 'src/tools/terminalExec.ts'), 'utf8');
  const regSrc = fs.readFileSync(path.join(root, 'src/tools/terminalProcessRegistry.ts'), 'utf8');
  const approvalSrc = fs.readFileSync(path.join(root, 'webview-ui/toolApprovalActions.ts'), 'utf8');

  assert.match(execSrc, /detached:\s*process\.platform !== 'win32'/);
  assert.match(execSrc, /stdio:\s*\['ignore', 'pipe', 'pipe'\]/);
  assert.match(execSrc, /registerTerminalProcess\(callId, child, \(\) => finish\(null, 'SIGTERM'\)\)/);
  assert.match(execSrc, /child\.once\('exit'/);

  assert.match(regSrc, /process\.kill\(-pid, sig\)/);
  assert.match(regSrc, /taskkill/);
  assert.match(regSrc, /entry\.onForceFinish\?\.\(\)/);

  assert.match(approvalSrc, /revealKill/);
});

test('all auto and probe terminal callers resolve timeout from settings/config via getTerminalTimeoutMs', () => {
  const callers = [
    'src/engine/modes/auto/autoVerify.ts',
    'src/engine/modes/auto/autoCommandStep.ts',
    'src/engine/modes/probe/probeStateMachine.ts',
    'src/engine/modes/probe/probeSteps.ts',
  ];
  for (const rel of callers) {
    const src = fs.readFileSync(path.join(root, rel), 'utf8');
    assert.match(src, /getTerminalTimeoutMs\(\)/, `${rel} should use getTerminalTimeoutMs()`);
    assert.doesNotMatch(src, /runStreamingTerminal\([^)]*,\s*(?:45000|60000)\s*\)/, `${rel} should not hardcode terminal timeout`);
  }
});
