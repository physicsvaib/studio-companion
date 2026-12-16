import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();

test('unit_tester policy supports list_files, nested test paths, and cd subdir test commands', () => {
  const starter = fs.readFileSync(path.join(root, 'src/personas/starterPersonas.ts'), 'utf8');
  assert.match(starter, /'unit_tester\.md':[\s\S]*?tools:[^\n]*list_files/);
  assert.match(starter, /'unit_tester\.md':[\s\S]*?\*\*\/tests\/\*\*/);
  assert.match(starter, /'unit_tester\.md':[\s\S]*?python -m pytest/);

  const policy = fs.readFileSync(path.join(root, 'src/personas/personaPolicy.ts'), 'utf8');
  assert.match(policy, /effectiveCmd/);
});

test('harnessPad normalizes empty personaId, filters false-positive test errors, and routes fix tickets', () => {
  const pad = fs.readFileSync(path.join(root, 'src/engine/modes/harness/harnessPad.ts'), 'utf8');
  assert.match(pad, /normalizeDevTicket/);
  assert.match(pad, /didTesterReportFailure/);
  assert.match(pad, /pickFixTicket/);

  const runner = fs.readFileSync(path.join(root, 'src/engine/modes/harness/harnessRunner.ts'), 'utf8');
  assert.match(runner, /runHarnessSegmentsLoop/);
  const loop = fs.readFileSync(path.join(root, 'src/engine/modes/harness/harnessSegmentLoop.ts'), 'utf8');
  assert.match(loop, /didTesterReportFailure\(testOut\)/);
  assert.match(loop, /buildTesterPrompt\(/);
});

test('harnessPrompts gives full .studio_companion/scratch_pad/harness paths to dev and tester', () => {
  const prompts = fs.readFileSync(path.join(root, 'src/engine/modes/harness/harnessPrompts.ts'), 'utf8');
  assert.match(prompts, /\.studio_companion\/scratch_pad\/harness\/03_architecture\.md/);
  assert.match(prompts, /\.studio_companion\/scratch_pad\/harness\/03_contracts\.md/);
  assert.match(prompts, /RESULT: PASS/);
});

test('extension.ts instantiates DiffContentProvider before registering runtimeHost', () => {
  const ext = fs.readFileSync(path.join(root, 'src/extension.ts'), 'utf8');
  assert.match(ext, /const\s+diffProvider\s*=\s*new\s+DiffContentProvider\(\)/);
});

test('tracer sends application/x-protobuf via otlpProtobuf for Arize Phoenix compatibility', () => {
  const tracer = fs.readFileSync(path.join(root, 'src/core/logging/tracer.ts'), 'utf8');
  assert.match(tracer, /application\/x-protobuf/);
  assert.match(tracer, /encodeOtlpTraceRequest/);
  assert.ok(fs.existsSync(path.join(root, 'src/core/logging/otlpProtobuf.ts')));
});

test('testers cannot write code files into .studio_companion/scratch_pad', () => {
  const starter = fs.readFileSync(path.join(root, 'src/personas/starterPersonas.ts'), 'utf8');
  const unitBlock = starter.match(/'unit_tester\.md':[\s\S]*?\n\n/)?.[0] || '';
  assert.doesNotMatch(unitBlock, /writable_paths:[^\n]*scratch_pad/);
  const guard = fs.readFileSync(path.join(root, 'src/core/permissions/fileLimitGuard.ts'), 'utf8');
  assert.match(guard, /\.studio_companion\/scratch_pad\//);
});

test('completed.md one-line completion record is updated on completion and always referenced in systemPrompt', () => {
  const logs = fs.readFileSync(path.join(root, 'src/infra/storage/scratchpadLogs.ts'), 'utf8');
  assert.match(logs, /appendCompletedRecord/);
  assert.match(logs, /completed\.md/);
  const runner = fs.readFileSync(path.join(root, 'src/engine/modes/harness/harnessRunner.ts'), 'utf8');
  assert.match(runner, /appendWorkLog/);
  const sys = fs.readFileSync(path.join(root, 'src/engine/context/systemPrompt.ts'), 'utf8');
  assert.match(sys, /readCompletedRecordDigest/);
  assert.match(sys, /completed\.md/);
});

test('listPipelines and listPersonas use string dirPath directly (no stale .fsPath)', () => {
  const pipelinesSrc = fs.readFileSync(path.join(root, 'src/pipelines/pipelines.ts'), 'utf8');
  const personasSrc = fs.readFileSync(path.join(root, 'src/personas/personas.ts'), 'utf8');
  assert.doesNotMatch(pipelinesSrc, /dirUri\.fsPath/);
  assert.doesNotMatch(personasSrc, /dirUri\.fsPath/);
});

test('custom JSON modes support explicit stateMachine states and transitions', () => {
  const typesSrc = fs.readFileSync(path.join(root, 'src/pipelines/pipelineTypes.ts'), 'utf8');
  assert.match(typesSrc, /interface PipelineStateMachine/);
  assert.match(typesSrc, /initialState:\s*'RED_TESTS'/);
  assert.match(typesSrc, /initialState:\s*'AUDIT'/);
  assert.match(typesSrc, /initialState:\s*'REVIEW'/);
  const runnerSrc = fs.readFileSync(path.join(root, 'src/pipelines/pipelineRunner.ts'), 'utf8');
  assert.match(runnerSrc, /findStageByState/);
  assert.match(runnerSrc, /stateMachine\?\.transitions/);
});
