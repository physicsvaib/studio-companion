import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

function makeTempWorkspace() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sc-cwd-'));
  fs.mkdirSync(path.join(root, 'tictactoe'));
  return root;
}

const isInsideRoot = (root, target) => target === root || target.startsWith(root + path.sep);

function resolveTerminalCommandAndCwd(workspaceRoot, rawCwd, rawCommand) {
  const root = path.resolve(workspaceRoot);
  let targetCwd = root;
  if (typeof rawCwd === 'string' && rawCwd.trim()) {
    const sub = rawCwd.trim();
    const resolved = path.resolve(root, sub);
    if (!isInsideRoot(root, resolved)) return { error: `Tool error: cwd "${sub}" must stay inside the open VS Code workspace.` };
    if (!fs.existsSync(resolved) || !fs.statSync(resolved).isDirectory()) return { error: `Tool error: cwd directory "${sub}" does not exist in workspace.` };
    targetCwd = resolved;
  }
  let command = String(rawCommand || '').trim();
  const cdMatch = command.match(/^cd\s+(?:"([^"]+)"|'([^']+)'|(\S+))\s*&&\s*(.+)$/s);
  if (cdMatch) {
    const cdArg = (cdMatch[1] || cdMatch[2] || cdMatch[3] || '').trim();
    const rest = (cdMatch[4] || '').trim();
    if (cdArg && path.isAbsolute(cdArg)) {
      const absTarget = path.resolve(cdArg);
      if (isInsideRoot(root, absTarget)) {
        if (!fs.existsSync(absTarget) || !fs.statSync(absTarget).isDirectory()) return { error: `Tool error: Subdirectory does not exist.` };
        targetCwd = absTarget;
        command = rest;
      } else {
        return { error: `Tool error: Do not use absolute path "${cdArg}".` };
      }
    }
  }
  if (!command) return { error: 'Tool error: Empty terminal command.' };
  return { cwd: targetCwd, command };
}

test('resolveTerminalCommandAndCwd accepts relative cwd subdirectory', () => {
  const root = makeTempWorkspace();
  const res = resolveTerminalCommandAndCwd(root, 'tictactoe', 'cargo build --release');
  assert.equal(res.cwd, path.join(root, 'tictactoe'));
  assert.equal(res.command, 'cargo build --release');
  fs.rmSync(root, { recursive: true, force: true });
});

test('resolveTerminalCommandAndCwd normalizes in-workspace absolute cd path', () => {
  const root = makeTempWorkspace();
  const res = resolveTerminalCommandAndCwd(root, undefined, `cd ${path.join(root, 'tictactoe')} && cargo test`);
  assert.equal(res.cwd, path.join(root, 'tictactoe'));
  assert.equal(res.command, 'cargo test');
  fs.rmSync(root, { recursive: true, force: true });
});

test('resolveTerminalCommandAndCwd blocks outside absolute cd and parent traversal cwd', () => {
  const root = makeTempWorkspace();
  assert.match(resolveTerminalCommandAndCwd(root, '../etc', 'ls').error, /must stay inside/);
  assert.match(resolveTerminalCommandAndCwd(root, undefined, 'cd /home/other/proj && cargo build').error, /Do not use absolute path/);
  fs.rmSync(root, { recursive: true, force: true });
});
