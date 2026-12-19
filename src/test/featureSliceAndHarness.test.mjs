import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const read = (rel) => fs.readFileSync(path.resolve(rel), 'utf8');

test('intentClarifier is wired into userMessagePipeline across all modes with One-Feature rule', () => {
  const clarifier = read('src/engine/routing/intentClarifier.ts');
  assert.match(clarifier, /needsIntentClarification/);
  assert.match(clarifier, /interactiveDoubt/);
  assert.match(clarifier, /Work ONLY on this single confirmed feature/);

  const pipe = read('src/ui/controllers/userMessagePipeline.ts');
  assert.match(pipe, /clarifyIntentIfNeeded/);

  const sys = read('src/engine/context/systemPrompt.ts');
  assert.match(sys, /One-Feature Focus Rule/);

  const planner = read('src/engine/modes/express/expressPlanner.ts');
  assert.match(planner, /One-Feature Rule/);
});

test('harness supports living architecture, QA segmentation, Tester<->Dev iteration, rollback, and human escalation', () => {
  const pad = read('src/engine/modes/harness/harnessPad.ts');
  assert.match(pad, /'03_segments\.md'/);
  assert.match(pad, /'qa_segment'/);
  assert.match(pad, /completedSegments/);

  const segs = read('src/engine/modes/harness/harnessSegments.ts');
  assert.match(segs, /parseHarnessSegments/);
  assert.match(segs, /confused/);

  const prompts = read('src/engine/modes/harness/harnessPrompts.ts');
  assert.match(prompts, /living architecture/i);
  assert.match(prompts, /buildQaSegmentPrompt/);
  assert.match(prompts, /buildSegmentRescuePrompt/);
  assert.match(prompts, /ARCH_ADJUSTMENT_NEEDED/);

  const loop = read('src/engine/modes/harness/harnessSegmentLoop.ts');
  assert.match(loop, /revertSnapshots/);
  assert.match(loop, /buildSegmentRescuePrompt/);
  assert.match(loop, /requestSegmentEscalation/);

  const runner = read('src/engine/modes/harness/harnessRunner.ts');
  assert.match(runner, /qa_segment/);
  assert.match(runner, /runHarnessSegmentsLoop/);

  const host = read('src/ui/runners/harnessHost.ts');
  assert.match(host, /requestSegmentEscalation/);
  assert.match(host, /interactiveDoubt/);
});

test('architect prompts require Mermaid diagrams and AttentionNotifier provides prevalent notifications', () => {
  const prompts = read('src/engine/modes/harness/harnessPrompts.ts');
  assert.match(prompts, /Mermaid/i);
  const notifier = read('src/ui/sidebar/attentionNotifier.ts');
  assert.match(notifier, /createStatusBarItem/);
  assert.match(notifier, /view\.badge/);
  assert.match(notifier, /attentionAlert/);
  const sp = read('src/ui/sidebar/SidebarProvider.ts');
  assert.match(sp, /AttentionNotifier/);
});

test('needsIntentClarification treats cohesive init/setup tasks as clear without splitting', () => {
  const rules = read('src/engine/routing/intentClarifyRules.ts');
  assert.match(rules, /COHESIVE_TASK_RE/);
  assert.match(rules, /if \(COHESIVE_TASK_RE\.test\(trimmed\)\) return false;/);
  const clarifier = read('src/engine/routing/intentClarifier.ts');
  assert.match(clarifier, /ONE cohesive task/);
});
