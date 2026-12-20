import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

test('queryExpanderRules detects broad/underspecified requests and ignores concrete file edits', () => {
  const rules = read('src/engine/routing/queryExpanderRules.ts');
  assert.match(rules, /MAX_CLARIFY_QUESTIONS\s*=\s*3/);
  assert.match(rules, /needsQueryExpansion/);
  assert.match(rules, /game\\s\+agent/);
  assert.match(rules, /like\\s\+/);
  assert.match(rules, /parseExpansionJson/);
});

test('taskDecomposer supports large-scale decomposition, autonomous harness/auto mode, and N-step slicing', () => {
  const decomposer = read('src/engine/routing/taskDecomposer.ts');
  assert.match(decomposer, /MAX_DECOMPOSE_STEPS\s*=\s*150/);
  assert.match(decomposer, /parseDecomposeJson/);
  assert.match(decomposer, /parseRequestedStepCount/);
  assert.match(decomposer, /if \(opts\.autonomous\)/);
  assert.match(decomposer, /Execute ONLY Steps 1–\$\{count\}/);
  assert.match(decomposer, /STOP after step \$\{count\}/);
  assert.match(decomposer, /return expandAndClarifyQuery\(opts\)/);
});

test('queryExpander enforces 3-question cap, asks to reprompt after 3, and confirms expanded scope', () => {
  const expander = read('src/engine/routing/queryExpander.ts');
  assert.match(expander, /MAX_CLARIFY_QUESTIONS/);
  assert.match(expander, /Clarify Intent \(\$\{round \+ 1\}\/\$\{MAX_CLARIFY_QUESTIONS\}\)/);
  assert.match(expander, /Intent is still unclear after \*\*\$\{MAX_CLARIFY_QUESTIONS\} clarifying questions\*\*/);
  assert.match(expander, /cancelled:\s*true/);
  assert.match(expander, /Confirm Expanded Scope/);
  assert.match(expander, /Shrink to smallest possible MVP first/);
  assert.match(expander, /Cancel — I will rewrite my prompt/);
});

test('preprocess and userMessagePipeline route broad tasks across all modes into decomposeOrClarify', () => {
  const preprocess = read('src/engine/routing/preprocess.ts');
  assert.match(preprocess, /needsQueryExpansion/);
  assert.match(preprocess, /needsExpansion:\s*needsQueryExpansion/);
  const pipe = read('src/ui/controllers/userMessagePipeline.ts');
  assert.match(pipe, /decomposeOrClarify/);
  assert.match(pipe, /autonomous:\s*mode === 'harness' \|\| mode === 'auto'/);
  assert.match(pipe, /exp\.cancelled/);
});
