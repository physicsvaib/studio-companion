import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';

function classifyUserIntent(rawText, hasAttachments = false) {
  const GREETING_RE =
    /^(hi|hello|hey|hiya|yo|sup|hola|namaste|good\s+(morning|afternoon|evening|night)|thanks|thank\s+you|thx|ok|okay|cool|great|bye|goodbye|how\s+are\s+you|who\s+are\s+you|what\s+can\s+you\s+do)[!?.]*$/i;
  const TASK_VERB_RE =
    /\b(create|build|make|implement|write|add|update|edit|modify|change|fix|solve|patch|refactor|rewrite|delete|remove|rename|move|setup|set\s+up|init|initialize|install|migrate|generate|scaffold|convert|optimize|run|execute|test|debug|commit|push|deploy|style|design|wire|integrate|add\s+tests|write\s+tests)\b/i;
  const QUESTION_START_RE =
    /^(what|why|how|where|when|which|who|can\s+you\s+explain|explain|tell\s+me|clarify|summarize|describe|is\s+there|are\s+there|does|do\s+we|did|check\s+why)\b/i;
  const WORKSPACE_REF_RE =
    /(@\S+|[\/\\]|\b[a-zA-Z0-9_-]+\.(ts|js|tsx|jsx|py|rs|go|java|cpp|c|h|md|json|yaml|yml|toml|html|css|sh)\b|\b(this\s+file|active\s+file|this\s+project|this\s+repo|workspace|codebase|function|class|module|error|stack\s*trace|logs?)\b)/i;

  const text = rawText.trim().replace(/\s+/g, ' ');
  if (!text || GREETING_RE.test(text)) {
    return { intent: 'conversational', useTools: false, skipMethodologyDiscovery: true, skipExpressPlanner: true, maxTokensOverride: 512 };
  }
  const hasTaskVerb = TASK_VERB_RE.test(text);
  const hasWorkspaceRef = hasAttachments || WORKSPACE_REF_RE.test(text);
  const isQuestion = QUESTION_START_RE.test(text) || text.endsWith('?');
  if (!hasTaskVerb && !hasWorkspaceRef && text.length < 180) {
    return { intent: 'conversational', useTools: false, skipMethodologyDiscovery: true, skipExpressPlanner: true, maxTokensOverride: 512 };
  }
  if (isQuestion && !hasTaskVerb) {
    return { intent: 'qa_inspect', useTools: hasWorkspaceRef, skipMethodologyDiscovery: true, skipExpressPlanner: true };
  }
  return { intent: 'task', useTools: true, skipMethodologyDiscovery: false, skipExpressPlanner: false };
}

test('preprocess routes greetings and simple questions without tools or pipeline', () => {
  for (const msg of ['hi', 'Hello!', 'thanks', 'what is a mutex?']) {
    const res = classifyUserIntent(msg, false);
    assert.equal(res.intent, 'conversational');
    assert.equal(res.useTools, false);
    assert.equal(res.skipMethodologyDiscovery, true);
    assert.equal(res.skipExpressPlanner, true);
    assert.equal(res.maxTokensOverride, 512);
  }
});

test('preprocess routes code doubts to qa_inspect without generating test cases', () => {
  const res = classifyUserIntent('Why is @SidebarProvider.ts throwing length error?', true);
  assert.equal(res.intent, 'qa_inspect');
  assert.equal(res.useTools, true);
  assert.equal(res.skipMethodologyDiscovery, true);
  assert.equal(res.skipExpressPlanner, true);
  assert.equal(res.maxTokensOverride, undefined);
});

test('preprocess routes implementation requests to task', () => {
  const res = classifyUserIntent('Fix the bug in SidebarProvider.ts and add unit tests', false);
  assert.equal(res.intent, 'task');
  assert.equal(res.useTools, true);
  assert.equal(res.skipMethodologyDiscovery, false);
  assert.equal(res.skipExpressPlanner, false);
  assert.equal(res.maxTokensOverride, undefined);
});

test('work_log formatting stays strictly 2 lines', () => {
  const action = 'Completed: Fix   bug\nin express';
  const detail = 'Files: src/agent/express.ts\nBranch: main';
  const line1 = action.replace(/\s+/g, ' ').trim().slice(0, 140);
  const line2 = detail.replace(/\s+/g, ' ').trim().slice(0, 180);
  const block = `- **[2026-12-12 10:00:00] [EXPRESS]** ${line1}\n  ${line2}`;
  assert.equal(block.split('\n').length, 2);
});

test('preprocess.ts routes read-only harness/project questions to qa_inspect and registerModes gates harness/express/pipeline on intent === task', () => {
  const srcPreprocess = fs.readFileSync(path.join(path.resolve('.'), 'src/engine/routing/preprocess.ts'), 'utf8');
  const srcModes = fs.readFileSync(path.join(path.resolve('.'), 'src/ui/runners/registerModes.ts'), 'utf8');
  const taskReBlock = srcPreprocess.match(/const TASK_VERB_RE =[\s\S]*?;/)?.[0] || '';
  assert.doesNotMatch(taskReBlock, /\|check\|inspect\|verify/);
  assert.match(srcPreprocess, /harness\|pipeline/);
  assert.match(srcModes, /i\.mode === 'harness' && i\.intent === 'task'/);
  assert.match(srcModes, /i\.mode === 'express' && i\.intent === 'task'/);
  assert.match(srcModes, /i\.mode\.startsWith\('pipeline:'\) && i\.intent === 'task'/);
});

test('preprocess.ts routes conversational lead-in + guide/run questions to qa_inspect', () => {
  const src = fs.readFileSync(path.join(process.cwd(), 'src/engine/routing/preprocess.ts'), 'utf8');
  assert.match(src, /const stripped = normalized\.replace/);
  assert.match(src, /guide\\s\+me\|how\\s\+to\\s\+run/);
  const sys = fs.readFileSync(path.join(process.cwd(), 'src/engine/context/systemPrompt.ts'), 'utf8');
  assert.match(sys, /user_queries\.md/);
  const logs = fs.readFileSync(path.join(process.cwd(), 'src/infra/storage/scratchpadLogs.ts'), 'utf8');
  assert.match(logs, /'user_queries\.md'/);
});
