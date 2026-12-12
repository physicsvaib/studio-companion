import test from 'node:test';
import assert from 'node:assert/strict';

const DEFAULT_MAX_AGENT_STEPS = 12;
const MAX_AGENT_STEPS_CAP = 100;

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
  assert.equal(resolveMaxAgentSteps({ max_agent_steps: 25 }, 12), 25);
});

test('resolveMaxAgentSteps falls back to VS Code setting when config value is null', () => {
  assert.equal(resolveMaxAgentSteps({ max_agent_steps: null }, 30), 30);
});

test('resolveMaxAgentSteps falls back to default 12 when both are unset', () => {
  assert.equal(resolveMaxAgentSteps({ max_agent_steps: null }, undefined), 12);
});

test('resolveMaxAgentSteps clamps values to 1..100', () => {
  assert.equal(resolveMaxAgentSteps({ max_agent_steps: 500 }, 12), 100);
  assert.equal(resolveMaxAgentSteps({ max_agent_steps: null }, 0), 12);
  assert.equal(resolveMaxAgentSteps({ max_agent_steps: 0.4 }, 15), 15);
});
