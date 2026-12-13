import test from 'node:test';
import assert from 'node:assert/strict';

function isContinueCommand(text) {
  return /^(?:continue|resume|proceed|keep\s+going|pick\s+up|carry\s+on)(?:\s+(?:please|from\s+where.*|harness|pipeline|task|it))?[!.]*$/i.test(text.trim());
}

const STAGE_ORDER = ['project_map', 'pm', 'gate1', 'qa_plan', 'architect', 'gate2', 'dev', 'qa', 'done'];
const stageAtLeast = (cur, target) => STAGE_ORDER.indexOf(cur) >= STAGE_ORDER.indexOf(target);

test('isContinueCommand matches continue/resume variants and ignores new tasks', () => {
  assert.equal(isContinueCommand('continue'), true);
  assert.equal(isContinueCommand('Resume from where you left off!'), true);
  assert.equal(isContinueCommand('keep going please'), true);
  assert.equal(isContinueCommand('continue implementing the login page with OAuth'), false);
});

test('stageAtLeast orders harness checkpoints monotonically for crash resume', () => {
  assert.equal(stageAtLeast('gate2', 'architect'), true);
  assert.equal(stageAtLeast('gate2', 'dev'), false);
  assert.equal(stageAtLeast('qa', 'dev'), true);
});
