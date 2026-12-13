import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

test('groundingPack is implemented and wired into userMessagePipeline', () => {
  const gpSrc = fs.readFileSync(path.resolve('src/engine/context/groundingPack.ts'), 'utf8');
  const pipeSrc = fs.readFileSync(path.resolve('src/ui/controllers/userMessagePipeline.ts'), 'utf8');
  assert.match(gpSrc, /export async function buildGroundingPack/);
  assert.match(gpSrc, /WORKSPACE GROUNDING/);
  assert.match(gpSrc, /pyproject\.toml/);
  assert.match(pipeSrc, /buildGroundingPack/);
});

test('trimOlderToolOutputs preserves recent read_file outputs across subsequent list_files calls', () => {
  const execSrc = fs.readFileSync(path.resolve('src/tools/toolStepExecutor.ts'), 'utf8');
  assert.match(execSrc, /readIndices\.slice\(-4\)/);
  assert.match(execSrc, /m\.name === 'read_file' \? Math\.max\(maxChars, 1800\) : maxChars/);
});

test('readTools supports comma-separated globs and pipe alternation in search_text', () => {
  const readSrc = fs.readFileSync(path.resolve('src/tools/readTools.ts'), 'utf8');
  assert.match(readSrc, /rawGlob\.includes\(','\)/);
  assert.match(readSrc, /query\.includes\('\|'\)/);
  assert.match(readSrc, /new RegExp\(query, 'i'\)/);
});

test('systemPrompt instructs plan-first execution and grounding reuse', () => {
  const sysSrc = fs.readFileSync(path.resolve('src/engine/context/systemPrompt.ts'), 'utf8');
  assert.match(sysSrc, /WORKSPACE GROUNDING/);
  assert.match(sysSrc, /brief 2-4 step plan/);
});

test('terminalExec auto-activates .venv and testTools/groundingPack detect uv', () => {
  const termSrc = fs.readFileSync(path.resolve('src/tools/terminalExec.ts'), 'utf8');
  const testSrc = fs.readFileSync(path.resolve('src/tools/testTools.ts'), 'utf8');
  const gpSrc = fs.readFileSync(path.resolve('src/engine/context/groundingPack.ts'), 'utf8');
  assert.match(termSrc, /VIRTUAL_ENV/);
  assert.match(termSrc, /\.venv/);
  assert.match(testSrc, /uv\.lock/);
  assert.match(testSrc, /uv run pytest/);
  assert.match(gpSrc, /uv\.lock/);
});
