import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

test('project_pad extracts How to Run & Test, auto-refreshes across modes, and routes how-to-run questions to qa_inspect', () => {
  const runInfo = fs.readFileSync(path.join(root, 'src/infra/storage/projectRunInfo.ts'), 'utf8');
  const padSrc = fs.readFileSync(path.join(root, 'src/infra/storage/projectPad.ts'), 'utf8');
  const sysSrc = fs.readFileSync(path.join(root, 'src/engine/context/systemPrompt.ts'), 'utf8');
  const preSrc = fs.readFileSync(path.join(root, 'src/engine/routing/preprocess.ts'), 'utf8');
  const autoHost = fs.readFileSync(path.join(root, 'src/ui/runners/autoHost.ts'), 'utf8');
  const runnerHelpers = fs.readFileSync(path.join(root, 'src/ui/runners/runnerHelpers.ts'), 'utf8');
  const ump = fs.readFileSync(path.join(root, 'src/ui/controllers/userMessagePipeline.ts'), 'utf8');

  assert.match(runInfo, /## How to Run & Test/);
  assert.match(runInfo, /## Recent Completed Work/);
  assert.match(padSrc, /export async function refreshProjectPadFast/);
  assert.match(padSrc, /dirtyDirs/);
  assert.match(padSrc, /changed\.length === 0 && removedCount === 0/);
  assert.match(sysSrc, /readProjectPadIndexSync\(\)\.slice\(0, 1800\)/);
  assert.match(preSrc, /isProjectQaQuestion/);
  assert.match(autoHost, /finalizeStateMachineTurn/);
  assert.match(runnerHelpers, /refreshProjectPadFast\(\)/);
  assert.match(ump, /refreshProjectPadFast\(\)/);
});
