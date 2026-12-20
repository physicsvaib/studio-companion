import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const read = (rel) => fs.readFileSync(path.resolve(rel), 'utf8');

test('tracer.ts implements AsyncLocalStorage parent-child spans and OTLP/HTTP export', () => {
  const src = read('src/core/logging/tracer.ts');
  assert.match(src, /AsyncLocalStorage<SpanContext>/);
  assert.match(src, /export async function withSpan/);
  assert.match(src, /export async function flushTraces/);
  assert.match(src, /parentSpanId/);
  assert.match(src, /resourceSpans/);
  assert.match(src, /http:\/\/localhost:6006\/v1\/traces/);
});

test('all major pipeline, LLM, tool, model, harness, and auto steps emit spans', () => {
  assert.match(read('src/ui/controllers/userMessagePipeline.ts'), /withSpan\('turn'/);
  assert.match(read('src/ui/controllers/userMessagePipeline.ts'), /withSpan\('pipeline\.route'/);
  assert.match(read('src/ui/controllers/userMessagePipeline.ts'), /withSpan\('pipeline\.grounding'/);
  assert.match(read('src/engine/loop/loopHelpers.ts'), /withSpan\('loop\.llm_step'/);
  assert.match(read('src/tools/toolStepExecutor.ts'), /withSpan\('tool\.exec'/);
  assert.match(read('src/infra/llm/providerAdapter.ts'), /withSpan\('llm\.streamChat'/);
  assert.match(read('src/infra/llm/providerAdapter.ts'), /withSpan\('llm\.completeOnce'/);
  assert.match(read('src/infra/llm/modelApi.ts'), /withSpan\('model\.load'/);
  assert.match(read('src/infra/llm/modelApi.ts'), /withSpan\('model\.unload'/);
  assert.match(read('src/engine/modes/auto/autoStateMachine.ts'), /withSpan\('auto\.index'/);
  assert.match(read('src/engine/modes/harness/harnessRunner.ts'), /withSpan\('harness\.stage'/);
});

test('openDebugManual command and Jaeger settings are registered in package.json and extension.ts', () => {
  const pkg = JSON.parse(read('package.json'));
  const cmd = pkg.contributes.commands.find((c) => c.command === 'studioCompanion.openDebugManual');
  assert.ok(cmd);
  assert.equal(cmd.title, 'Aquarium: Open Debug Manual');
  const props = Object.assign({}, ...pkg.contributes.configuration.map((c) => c.properties));
  assert.equal(props['studioCompanion.enableTracing'].default, true);
  assert.equal(props['studioCompanion.traceEndpoint'].default, 'http://localhost:6006/v1/traces');
  assert.match(read('src/extension.ts'), /studioCompanion\.openDebugManual/);
  assert.match(read('src/infra/platform/debugManual.ts'), /16686/);
});

test('createDebugReport command and Jaeger UI JSON export are wired', () => {
  const pkg = JSON.parse(read('package.json'));
  const cmd = pkg.contributes.commands.find((c) => c.command === 'studioCompanion.createDebugReport');
  assert.ok(cmd);
  assert.equal(cmd.title, 'Aquarium: Create Debug Report');
  assert.match(read('src/extension.ts'), /studioCompanion\.createDebugReport/);
  assert.match(read('src/core/logging/tracer.ts'), /export function buildJaegerUiTracesJson/);
  assert.match(read('src/infra/platform/debugReport.ts'), /export async function createJaegerDebugReportFiles/);
});

test('launchPhoenix command is registered for Python Arize Phoenix trace UI', () => {
  const pkg = JSON.parse(read('package.json'));
  const cmd = pkg.contributes.commands.find((c) => c.command === 'studioCompanion.launchPhoenix');
  assert.ok(cmd);
  assert.match(read('src/extension.ts'), /studioCompanion\.launchPhoenix/);
});
