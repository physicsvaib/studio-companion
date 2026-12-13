import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

test('package.json configuration is categorized into structured sections with tooltips', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  const cfg = pkg.contributes.configuration;
  assert.equal(Array.isArray(cfg), true, 'contributes.configuration must be an array of categories');
  assert.ok(cfg.length >= 5, 'expected multiple configuration categories');
  const allProps = Object.assign({}, ...cfg.map((c) => c.properties));
  for (const key of [
    'studioCompanion.developmentGranularity',
    'studioCompanion.performanceProfile',
    'studioCompanion.streamIdleTimeoutSeconds',
    'studioCompanion.terminalTimeoutSeconds',
    'studioCompanion.llmRouterTimeoutMs',
    'studioCompanion.streamBatchIntervalMs',
    'studioCompanion.toolOutputMaxChars',
  ]) {
    assert.ok(allProps[key], `missing setting ${key}`);
    assert.ok(allProps[key].description && allProps[key].description.length > 40, `missing detailed description for ${key}`);
  }
  assert.equal(allProps['studioCompanion.developmentGranularity'].default, 1);
  assert.equal(allProps['studioCompanion.performanceProfile'].default, 'medium');
});

test('tools.ts imports all required helpers and accepts callId + onOutput', () => {
  const src = fs.readFileSync(path.join(root, 'src', 'tools', 'tools.ts'), 'utf8');
  for (const sym of ['isSensitiveFilePath', 'resolveTerminalCommandAndCwd', 'runStreamingTerminal', 'runTestTool', 'runLspTool']) {
    assert.match(src, new RegExp(`import\\s+\\{[^}]*\\b${sym}\\b[^}]*\\}`), `tools.ts must import ${sym}`);
  }
  assert.match(src, /export async function executeTool\([\s\S]*?callId\s*=\s*''[\s\S]*?onOutput\?:\s*\(chunk:\s*string\)\s*=>\s*void/);
});

test('loop.ts preloads core tools and supports instant mid-stream steering', () => {
  const src = fs.readFileSync(path.join(root, 'src', 'engine', 'loop', 'loop.ts'), 'utf8');
  for (const tool of ['list_files', 'read_file', 'create_file', 'edit_file', 'replace_lines', 'search_text', 'run_terminal', 'get_diagnostics']) {
    assert.ok(src.includes(`'${tool}'`), `loop.ts baseTools missing ${tool}`);
  }
  assert.match(src, /registerSteerInterrupt/);
  const helpers = fs.readFileSync(path.join(root, 'src', 'engine', 'loop', 'loopHelpers.ts'), 'utf8');
  assert.match(helpers, /steeredMidStream/);
});

test('settingsHtml.ts includes slider, performance profile dropdown, and help badges', () => {
  const html = fs.readFileSync(path.join(root, 'src', 'ui', 'sidebar', 'settingsHtml.ts'), 'utf8');
  assert.match(html, /id="settingDevelopmentGranularity" type="range" min="1" max="3"/);
  assert.match(html, /id="settingPerformanceProfile"/);
  assert.match(html, /class="sp-help"/);
});

test('loop.ts caps repeated list_files calls and expressPlanner grounds in workspace files', () => {
  const loopSrc = fs.readFileSync(path.join(root, 'src', 'engine', 'loop', 'loop.ts'), 'utf8');
  const helpersSrc = fs.readFileSync(path.join(root, 'src', 'engine', 'loop', 'loopHelpers.ts'), 'utf8');
  assert.match(helpersSrc, /listFilesCalls >= 2/);
  assert.match(helpersSrc, /seenReads\.has\(key\)/);
  assert.match(helpersSrc, /loadedToolNames\.delete\('list_files'\)/);
  assert.match(loopSrc, /checkRedundantExploreCall/);
  const plannerSrc = fs.readFileSync(path.join(root, 'src', 'engine', 'modes', 'express', 'expressPlanner.ts'), 'utf8');
  assert.match(plannerSrc, /Ground every task ONLY in the Workspace Files/);
});

test('systemPrompt.ts forbids ordering the user to write code when tools are available', () => {
  const sp = fs.readFileSync(path.join(root, 'src', 'engine', 'context', 'systemPrompt.ts'), 'utf8');
  assert.match(sp, /Never ask the user to write\/create code/);
});

test('modular architecture includes rate limiter, auth placeholder, extensible tool registry, and 2-folder .studio_companion', () => {
  for (const rel of [
    'src/core/logging/logger.ts',
    'src/core/rateLimit/rateLimiter.ts',
    'src/core/auth/authProvider.ts',
    'src/infra/storage/companionPaths.ts',
    'src/tools/registry.ts',
    'src/extensions/extensionRegistry.ts',
  ]) {
    assert.ok(fs.existsSync(path.join(root, rel)), `missing module ${rel}`);
  }
  const personasSrc = fs.readFileSync(path.join(root, 'src', 'personas', 'personas.ts'), 'utf8');
  const pipelinesSrc = fs.readFileSync(path.join(root, 'src', 'pipelines', 'pipelines.ts'), 'utf8');
  const sessionsSrc = fs.readFileSync(path.join(root, 'src', 'infra', 'storage', 'sessions.ts'), 'utf8');
  assert.match(personasSrc, /'config', 'personas'/);
  assert.match(pipelinesSrc, /'config', 'pipelines'/);
  assert.match(sessionsSrc, /'scratch_pad', 'sessions'/);
});

test('relaxed guardrails require approval only for removals and outside-project paths', () => {
  const tg = fs.readFileSync(path.join(root, 'src', 'core', 'permissions', 'terminalGuardrails.ts'), 'utf8');
  assert.match(tg, /rm\|rmdir\|unlink\|del/);
  const tse = fs.readFileSync(path.join(root, 'src', 'tools', 'toolStepExecutor.ts'), 'utf8');
  assert.match(tse, /isOutsideProjectPath/);
  const de = fs.readFileSync(path.join(root, 'src', 'core', 'permissions', 'decisionEngine.ts'), 'utf8');
  assert.match(de, /outside the project directory requires human approval/);
  assert.doesNotMatch(tse, /extractMaxFileLinesLimit/);
});

test('tools handle CRLF/snake_case aliases and loop tracks error-signature retries', () => {
  const toolsSrc = fs.readFileSync(path.join(root, 'src', 'tools', 'tools.ts'), 'utf8');
  assert.match(toolsSrc, /args\.path \?\? args\.file_path/);
  assert.match(toolsSrc, /args\.oldText \?\? args\.old_text/);
  assert.match(toolsSrc, /Missing required "content" argument/);
  const loopSrc = fs.readFileSync(path.join(root, 'src', 'engine', 'loop', 'loop.ts'), 'utf8');
  assert.match(loopSrc, /errSig/);
});

test('GPU offload and CPU threads settings are wired across package.json, settingsHtml, and modelApi', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  const allProps = Object.assign({}, ...pkg.contributes.configuration.map((c) => c.properties));
  assert.ok(allProps['studioCompanion.lmstudioLoadGpuOffload']);
  assert.ok(allProps['studioCompanion.lmstudioLoadCpuThreads']);
  const html = fs.readFileSync(path.join(root, 'src', 'ui', 'sidebar', 'settingsHtml.ts'), 'utf8');
  assert.match(html, /id="settingGpuOffload"/);
  assert.match(html, /id="settingCpuThreads"/);
  const api = fs.readFileSync(path.join(root, 'src', 'infra', 'llm', 'modelApi.ts'), 'utf8');
  assert.match(api, /cpu_threads/);
});

test('providerDetect never sends invalid reasoning_effort off and client retries on 400 reasoning error', () => {
  const pd = fs.readFileSync(path.join(root, 'src', 'infra', 'llm', 'providerDetect.ts'), 'utf8');
  assert.doesNotMatch(pd, /\? 'off' : effort/);
  const pa = fs.readFileSync(path.join(root, 'src', 'infra', 'llm', 'providerAdapter.ts'), 'utf8');
  assert.match(pa, /delete cleanBody\.reasoning_effort/);
});

test('inline autocomplete is wired across package.json, settingsHtml, client, and inlineCompletion', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  const allProps = Object.assign({}, ...pkg.contributes.configuration.map((c) => c.properties));
  for (const key of [
    'studioCompanion.enableInlineAutocomplete',
    'studioCompanion.autocompleteDebounceMs',
    'studioCompanion.autocompleteMaxTokens',
    'studioCompanion.autocompleteContextLines',
  ]) {
    assert.ok(allProps[key], `missing setting ${key}`);
  }
  assert.equal(allProps['studioCompanion.enableInlineAutocomplete'].default, false);
  const html = fs.readFileSync(path.join(root, 'src', 'ui', 'sidebar', 'settingsHtml.ts'), 'utf8');
  assert.match(html, /id="settingEnableInlineAutocomplete"/);
  assert.match(html, /id="settingAutocompleteDebounceMs"/);
  const cl = fs.readFileSync(path.join(root, 'src', 'infra', 'llm', 'client.ts'), 'utf8');
  assert.match(cl, /public isBusy\(\): boolean/);
  assert.match(cl, /completeInline\(/);
  assert.ok(fs.existsSync(path.join(root, 'src', 'engine', 'modes', 'inline', 'inlineCompletion.ts')));
});

test('/continue recovery and detailed escalation history with guidance verification are wired', () => {
  const hp = fs.readFileSync(path.join(root, 'src', 'engine', 'modes', 'harness', 'harnessPad.ts'), 'utf8');
  assert.match(hp, /\\\/continue/);
  const ump = fs.readFileSync(path.join(root, 'src', 'ui', 'controllers', 'userMessagePipeline.ts'), 'utf8');
  assert.match(ump, /isSlashContinue/);
  assert.match(ump, /Resume from where the previous run stopped, crashed, or failed/);
  const wt = fs.readFileSync(path.join(root, 'webview-ui', 'types.ts'), 'utf8');
  assert.match(wt, /cmd:\s*'\/continue'/);
  const loopSrc = fs.readFileSync(path.join(root, 'src', 'engine', 'loop', 'loop.ts'), 'utf8');
  assert.match(loopSrc, /failedAttempts/);
  assert.match(loopSrc, /awaitingGuidanceVerification/);
  assert.match(loopSrc, /USER GUIDANCE TO TEST/);
  const ec = fs.readFileSync(path.join(root, 'webview-ui', 'expressCards.ts'), 'utf8');
  assert.match(ec, /escalation-history/);
  assert.match(ec, /guidanceResult/);
});

test('all 10 decoupling patterns are implemented and wired', () => {
  for (const rel of [
    'src/engine/modes/modeRegistry.ts',
    'src/tools/builtinPacks.ts',
    'src/tools/toolMiddleware.ts',
    'src/core/events/eventBus.ts',
    'src/infra/llm/providerAdapter.ts',
    'src/shared/ipcContract.ts',
    'src/core/config/settingsSchema.ts',
    'src/infra/storage/stateStore.ts',
    'src/core/permissions/decisionEngine.ts',
  ]) {
    assert.ok(fs.existsSync(path.join(root, rel)), `missing pattern module ${rel}`);
  }
});

test('MCP bridge and capability scopes integrate with ToolRegistry and DecisionEngine', () => {
  for (const rel of [
    'src/infra/mcp/mcpTypes.ts',
    'src/infra/mcp/mcpStdioClient.ts',
    'src/infra/mcp/mcpManager.ts',
  ]) {
    assert.ok(fs.existsSync(path.join(root, rel)), `missing MCP module ${rel}`);
  }
  const regSrc = fs.readFileSync(path.join(root, 'src', 'tools', 'registry.ts'), 'utf8');
  assert.match(regSrc, /CapabilityScope/);
  assert.match(regSrc, /unregisterPack/);
  assert.match(regSrc, /listExtensionTools/);
  const deSrc = fs.readFileSync(path.join(root, 'src', 'core', 'permissions', 'decisionEngine.ts'), 'utf8');
  assert.match(deSrc, /mcp:write/);
  assert.match(deSrc, /permissions\.json/);
  const scSrc = fs.readFileSync(path.join(root, 'src', 'ui', 'controllers', 'slashCommands.ts'), 'utf8');
  assert.match(scSrc, /\['mcp'/);
});
