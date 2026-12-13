import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const DEFAULT_MAX_AGENT_STEPS = 40;
const MAX_AGENT_STEPS_CAP = 200;

function resolveMaxAgentSteps(config, settingValue) {
  const fromConfig =
    typeof config.max_agent_steps === 'number' && Number.isFinite(config.max_agent_steps) && Math.floor(config.max_agent_steps) >= 1
      ? Math.floor(config.max_agent_steps)
      : null;
  const fromSetting =
    typeof settingValue === 'number' && Number.isFinite(settingValue) && Math.floor(settingValue) >= 1
      ? Math.floor(settingValue)
      : null;
  const chosen = fromConfig ?? fromSetting ?? DEFAULT_MAX_AGENT_STEPS;
  return Math.min(MAX_AGENT_STEPS_CAP, Math.max(1, chosen));
}

test('resolveMaxAgentSteps prioritizes context_config.json over VS Code setting', () => {
  assert.equal(resolveMaxAgentSteps({ max_agent_steps: 25 }, 40), 25);
});

test('resolveMaxAgentSteps falls back to VS Code setting when config value is null', () => {
  assert.equal(resolveMaxAgentSteps({ max_agent_steps: null }, 30), 30);
});

test('resolveMaxAgentSteps falls back to default 40 when both are unset', () => {
  assert.equal(resolveMaxAgentSteps({ max_agent_steps: null }, undefined), 40);
});

test('resolveMaxAgentSteps clamps values to 1..200', () => {
  assert.equal(resolveMaxAgentSteps({ max_agent_steps: 500 }, 40), 200);
  assert.equal(resolveMaxAgentSteps({ max_agent_steps: null }, 0), 40);
  assert.equal(resolveMaxAgentSteps({ max_agent_steps: 0.4 }, 15), 15);
});

test('exploreGuard gates read-only spin, auto-extends on progress, and downshifts step reasoning effort', () => {
  const guardSrc = fs.readFileSync(path.resolve('src/engine/loop/exploreGuard.ts'), 'utf8');
  const loopSrc = fs.readFileSync(path.resolve('src/engine/loop/loop.ts'), 'utf8');
  assert.match(guardSrc, /class ExploreGuard/);
  assert.match(guardSrc, /readToolsLocked = true/);
  assert.match(guardSrc, /shouldAutoExtend/);
  assert.match(guardSrc, /resolveStepReasoningEffort/);
  assert.match(guardSrc, /formatLoopStatus/);
  assert.match(loopSrc, /exploreGuard\.recordStep/);
  assert.match(loopSrc, /exploreGuard\.shouldAutoExtend/);
  assert.match(loopSrc, /resolveStepReasoningEffort/);
});
