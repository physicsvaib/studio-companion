import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

test('uddPrompt encodes Peer Programming, Head First, Feynman Name-Last, and stack-level decomposition', () => {
  const src = read('src/engine/modes/udd/uddPrompt.ts');
  assert.match(src, /PEER PROGRAMMING/i);
  assert.match(src, /Lead Architect/i);
  assert.match(src, /Head First/i);
  assert.match(src, /Name-Last/i);
  assert.match(src, /never mention raw tool names/i);
  assert.match(src, /stackFoundations/);
  assert.match(src, /discoveryPuzzle/);
  assert.match(src, /web_search/i);
});

test('peerCommentary hides raw tool calls and emits Lead Architect commentary in Peer Programming mode', () => {
  const pc = read('src/engine/modes/udd/peerCommentary.ts');
  const ar = read('src/ui/runners/agentTurnRunner.ts');
  assert.match(pc, /formatPeerToolCommentary/);
  assert.match(pc, /createPeerToolFilter/);
  assert.match(pc, /Peeking at/);
  assert.match(ar, /peerFilter\.onStart/);
  assert.match(ar, /peerFilter\.isHidden/);
});

test('Peer Programming state machine enforces terrain mapping, gut-check MCQs, web_search, and concept ledger', () => {
  const sm = read('src/engine/modes/udd/uddStateMachine.ts');
  const terrain = read('src/engine/modes/udd/uddTerrain.ts');
  const ledger = read('src/engine/modes/udd/uddLedger.ts');
  const host = read('src/ui/runners/uddHost.ts');
  assert.match(sm, /completeOnce/);
  assert.match(sm, /No clue/);
  assert.match(sm, /deps\.searchWeb/);
  assert.match(sm, /updateUddLedger/);
  assert.match(terrain, /parseUddTerrain/);
  assert.match(ledger, /udd_concepts\.md/);
  assert.match(host, /interactiveDoubt/);
  assert.match(host, /executeWebTool\('web_search'/);
});

test('Peer Programming mode is labeled and wired across types, registry, prompt builder, controller, and webview UI', () => {
  assert.match(read('src/infra/llm/types.ts'), /'udd'/);
  assert.match(read('webview-ui/types.ts'), /'udd'/);
  assert.match(read('src/ui/sidebar/webviewHtml.ts'), /option value="udd">Peer Programming</);
  assert.match(read('src/engine/context/systemPrompt.ts'), /buildUddModeNote/);
  assert.match(read('src/ui/controllers/turnContextBuilder.ts'), /buildUddGuidanceBlock/);
  assert.match(read('src/ui/runners/registerModes.ts'), /runUddTurn/);
  assert.match(read('src/ui/controllers/sessionController.ts'), /Peer Programming/);
});
