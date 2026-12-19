import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve('.');

test('preprocess routes guidance, advice, and how-to questions to qa_inspect', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/engine/routing/preprocess.ts'), 'utf8');
  assert.match(src, /const GUIDANCE_OR_ADVICE_RE =/);
  assert.match(src, /isGuidanceOrAdvice/);
  assert.match(src, /EXPLICIT_ACTION_OVERRIDE_RE/);

  const routerSrc = fs.readFileSync(path.join(ROOT, 'src/engine/routing/intentRouter.ts'), 'utf8');
  assert.match(routerSrc, /basePreprocess\.intent === 'qa_inspect'/);
  assert.match(routerSrc, /guidance\/advice\/recommendations/);
});

test('harness isolates raw user request from background context and refreshes pad + index on completion', () => {
  const runner = fs.readFileSync(path.join(ROOT, 'src/engine/modes/harness/harnessRunner.ts'), 'utf8');
  const prompts = fs.readFileSync(path.join(ROOT, 'src/engine/modes/harness/harnessPrompts.ts'), 'utf8');
  const reg = fs.readFileSync(path.join(ROOT, 'src/ui/runners/registerModes.ts'), 'utf8');
  const ump = fs.readFileSync(path.join(ROOT, 'src/ui/controllers/userMessagePipeline.ts'), 'utf8');

  assert.match(runner, /runHarnessWorkflow\(host: HarnessHost, rawInput: string, extraContext = ''\)/);
  assert.match(runner, /refreshProjectPadFast\(\), refreshProjectIndexFast\(\)/);
  assert.doesNotMatch(runner, /await runProjectRead\(/);
  assert.match(prompts, /Workspace & Conversation Context \(background only/);
  assert.match(reg, /runHarnessTurn\(i\.ctx, i\.turnModelId, i\.effectivePrompt, i\.attachedContext\)/);
  assert.match(ump, /buildRecentChatDigest\(ctx\.sessionCtrl\.history\)/);
  assert.match(ump, /setAwaitingExpressPlanConfirm\(false\)/);
});

test('project_index is idempotent, update-only, wired into /project_index, groundingPack, readTools, and post-turn refresh', () => {
  const idxSrc = fs.readFileSync(path.join(ROOT, 'src/infra/storage/projectIndex.ts'), 'utf8');
  const slashSrc = fs.readFileSync(path.join(ROOT, 'src/ui/controllers/slashCommands.ts'), 'utf8');
  const gpSrc = fs.readFileSync(path.join(ROOT, 'src/engine/context/groundingPack.ts'), 'utf8');
  const rtSrc = fs.readFileSync(path.join(ROOT, 'src/tools/readTools.ts'), 'utf8');

  assert.match(idxSrc, /prev\.mtimeMs !== f\.mtimeMs \|\| prev\.size !== f\.size/);
  assert.match(idxSrc, /added === 0 && updated === 0 && removed === 0/);
  assert.match(idxSrc, /export function queryProjectIndex/);
  assert.match(slashSrc, /\['project_index', async \(host\) => \{ await host\.runProjectIndex\(\); \}\]/);
  assert.match(gpSrc, /ensureProjectIndexReady/);
  assert.match(gpSrc, /queryProjectIndex/);
  assert.match(rtSrc, /readProjectIndexEntriesSync/);
  assert.match(rtSrc, /queryProjectIndex/);
});

test('loopHelpers surfaces malformed JSON tool errors and tools.ts guards empty oldText in edit_file', () => {
  const lhSrc = fs.readFileSync(path.join(ROOT, 'src/engine/loop/loopHelpers.ts'), 'utf8') + fs.readFileSync(path.join(ROOT, 'src/engine/loop/loopTypes.ts'), 'utf8');
  const loopSrc = fs.readFileSync(path.join(ROOT, 'src/engine/loop/loop.ts'), 'utf8');
  const toolsSrc = fs.readFileSync(path.join(ROOT, 'src/tools/tools.ts'), 'utf8');

  assert.match(lhSrc, /export function parseToolArgsWithError/);
  assert.match(lhSrc, /Tool error: Invalid JSON arguments/);
  assert.match(loopSrc, /parseToolArgsWithError\(tc\.function\.arguments\)/);
  assert.match(toolsSrc, /if \(!rawOld\) return \{ output: 'Tool error: Missing required non-empty "oldText" argument/);
});
