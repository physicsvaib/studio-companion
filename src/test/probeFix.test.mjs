import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

test('probeStateMachine uses WorkspaceIndex preloadedFiles/workspaceFiles/testCommand and no file has missing vscode imports', () => {
  const probeSrc = fs.readFileSync(path.join(root, 'src/engine/modes/probe/probeStateMachine.ts'), 'utf8');
  assert.doesNotMatch(probeSrc, /idx\.candidateFiles/);
  assert.doesNotMatch(probeSrc, /idx\.testRunnerHint/);
  assert.match(probeSrc, /idx\.preloadedFiles/);
  assert.match(probeSrc, /idx\.testCommand/);

  const wiSrc = fs.readFileSync(path.join(root, 'src/engine/modes/auto/workspaceIndex.ts'), 'utf8');
  assert.doesNotMatch(wiSrc, /\bvscode\./);
  assert.match(wiSrc, /findWorkspaceFiles/);

  const gpSrc = fs.readFileSync(path.join(root, 'src/engine/context/groundingPack.ts'), 'utf8');
  assert.doesNotMatch(gpSrc, /\bvscode\./);
  assert.match(gpSrc, /queryProjectIndex/);

  const attSrc = fs.readFileSync(path.join(root, 'src/ui/workspace/attachments.ts'), 'utf8');
  assert.match(attSrc, /import \* as vscode from 'vscode'/);
});
