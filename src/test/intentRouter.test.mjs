import test from 'node:test';
import assert from 'node:assert/strict';

function buildRouteDecision({ rawText, turnModelId, routing, fastModel, availableModels, preprocess, tierOverride }) {
  const defaultTier = preprocess.intent === 'conversational' ? 'chat_no_think' : preprocess.intent === 'qa_inspect' ? 'qa_light' : 'agent_deep';
  const tier = tierOverride ?? defaultTier;
  const candidate = routing.small_model || fastModel;
  const smallModelId = candidate && (availableModels.length === 0 || availableModels.some((m) => m.id === candidate)) ? candidate : turnModelId;

  const useSmallModel =
    routing.strategy === 'separate_models'
      ? tier === 'chat_no_think' || (tier === 'qa_light' && preprocess.skipTargetFolderPrompt)
      : routing.strategy === 'hybrid'
        ? tier === 'chat_no_think'
        : false;

  const targetModelId = useSmallModel ? smallModelId : turnModelId;
  const isComplex = rawText.length > 220 || /\b(architect|design|refactor|debug|race\s+condition|performance|security|memory|crash|oom|step\s+by\s+step|plan)\b/i.test(rawText);

  let reasoningEffort = routing.default_effort;
  if (tier === 'chat_no_think') reasoningEffort = 'none';
  else if (tier === 'qa_light') reasoningEffort = isComplex ? 'medium' : 'low';
  else if (tier === 'agent_deep') reasoningEffort = isComplex ? 'high' : routing.default_effort;

  return { tier, targetModelId, reasoningEffort, reasoningControl: routing.reasoning_control };
}

function applyReasoningControl(body, messages, effort, control = 'auto') {
  if (!effort || control === 'off') return messages;
  if (control === 'api_effort' || control === 'auto') body.reasoning_effort = effort;
  const tag = control === 'qwen_no_think' || (control === 'auto' && effort === 'none')
    ? (effort === 'none' ? '/no_think' : effort === 'high' ? '/think' : '')
    : '';
  if (!tag) return messages;
  const idx = [...messages].reverse().findIndex((m) => m.role === 'user');
  if (idx < 0) return messages;
  const targetIdx = messages.length - 1 - idx;
  const target = messages[targetIdx];
  const copy = messages.slice();
  if (typeof target.content === 'string') {
    if (!target.content.includes(tag)) copy[targetIdx] = { ...target, content: `${target.content}\n${tag}` };
  } else if (Array.isArray(target.content)) {
    copy[targetIdx] = {
      ...target,
      content: target.content.map((p, i) => (i === 0 && p.type === 'text' && !p.text.includes(tag) ? { ...p, text: `${p.text}\n${tag}` } : p)),
    };
  }
  return copy;
}

const models = [{ id: 'qwen3-32b' }, { id: 'qwen3-1.7b' }];

test('hybrid strategy routes greeting to small_model with no thinking and tasks to main model', () => {
  const routing = { strategy: 'hybrid', small_model: 'qwen3-1.7b', use_llm_router: true, reasoning_control: 'auto', default_effort: 'medium' };
  const chat = buildRouteDecision({
    rawText: 'hi',
    turnModelId: 'qwen3-32b',
    routing,
    fastModel: null,
    availableModels: models,
    preprocess: { intent: 'conversational', skipTargetFolderPrompt: true },
  });
  assert.equal(chat.targetModelId, 'qwen3-1.7b');
  assert.equal(chat.reasoningEffort, 'none');

  const deep = buildRouteDecision({
    rawText: 'debug why the extension host is crashing on OOM',
    turnModelId: 'qwen3-32b',
    routing,
    fastModel: null,
    availableModels: models,
    preprocess: { intent: 'task', skipTargetFolderPrompt: false },
  });
  assert.equal(deep.targetModelId, 'qwen3-32b');
  assert.equal(deep.reasoningEffort, 'high');
});

test('single_model_effort keeps same model and varies reasoningEffort by intent', () => {
  const routing = { strategy: 'single_model_effort', small_model: 'qwen3-1.7b', use_llm_router: false, reasoning_control: 'auto', default_effort: 'medium' };
  const chat = buildRouteDecision({
    rawText: 'hello!',
    turnModelId: 'qwen3-32b',
    routing,
    fastModel: null,
    availableModels: models,
    preprocess: { intent: 'conversational', skipTargetFolderPrompt: true },
  });
  assert.equal(chat.targetModelId, 'qwen3-32b');
  assert.equal(chat.reasoningEffort, 'none');

  const qa = buildRouteDecision({
    rawText: 'what does this function return?',
    turnModelId: 'qwen3-32b',
    routing,
    fastModel: null,
    availableModels: models,
    preprocess: { intent: 'qa_inspect', skipTargetFolderPrompt: false },
  });
  assert.equal(qa.targetModelId, 'qwen3-32b');
  assert.equal(qa.reasoningEffort, 'low');
});

test('separate_models routes general QA to small_model and workspace QA to main model', () => {
  const routing = { strategy: 'separate_models', small_model: 'qwen3-1.7b', use_llm_router: true, reasoning_control: 'api_effort', default_effort: 'medium' };
  const generalQa = buildRouteDecision({
    rawText: 'what is a closure in js?',
    turnModelId: 'qwen3-32b',
    routing,
    fastModel: null,
    availableModels: models,
    preprocess: { intent: 'qa_inspect', skipTargetFolderPrompt: true },
  });
  assert.equal(generalQa.targetModelId, 'qwen3-1.7b');

  const repoQa = buildRouteDecision({
    rawText: 'check src/agent/loop.ts for bugs',
    turnModelId: 'qwen3-32b',
    routing,
    fastModel: null,
    availableModels: models,
    preprocess: { intent: 'qa_inspect', skipTargetFolderPrompt: false },
  });
  assert.equal(repoQa.targetModelId, 'qwen3-32b');
});

test('applyReasoningControl sets reasoning_effort and /no_think without mutating original messages', () => {
  const orig = [{ role: 'user', content: 'hi' }];
  const body = {};
  const out = applyReasoningControl(body, orig, 'none', 'auto');
  assert.equal(body.reasoning_effort, 'none');
  assert.equal(out[0].content, 'hi\n/no_think');
  assert.equal(orig[0].content, 'hi');

  const bodyOff = {};
  const outOff = applyReasoningControl(bodyOff, orig, 'none', 'off');
  assert.equal(bodyOff.reasoning_effort, undefined);
  assert.equal(outOff[0].content, 'hi');
});
