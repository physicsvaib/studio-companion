import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const read = (rel) => fs.readFileSync(path.resolve(rel), 'utf8');

test('.studio_companion/extensions houses mcps/mcp.json, skills, and prompts with MCP prompt/resource support', () => {
  const pathsSrc = read('src/infra/storage/companionPaths.ts');
  assert.match(pathsSrc, /'extensions', 'mcps', 'mcp\.json'/);
  assert.match(pathsSrc, /'extensions', 'skills'/);
  assert.match(pathsSrc, /'extensions', 'prompts'/);

  const mcpSrc = read('src/infra/mcp/mcpManager.ts');
  assert.match(mcpSrc, /getMcpConfigPath/);
  assert.match(mcpSrc, /listPrompts/);
  assert.match(mcpSrc, /listResources/);
  assert.match(mcpSrc, /hello-local/);
  assert.match(mcpSrc, /filesystem/);

  const clientSrc = read('src/infra/mcp/mcpStdioClient.ts');
  assert.match(clientSrc, /prompts\/list/);
  assert.match(clientSrc, /prompts\/get/);
  assert.match(clientSrc, /resources\/list/);
  assert.match(clientSrc, /resources\/read/);

  const skillsSrc = read('src/extensions/skillsLoader.ts');
  assert.match(skillsSrc, /SKILL\.md/);
  assert.match(skillsSrc, /resolveSkillsForPrompt/);
  assert.match(skillsSrc, /clean-code/);
  assert.match(skillsSrc, /test-first/);

  const promptsSrc = read('src/extensions/promptsLoader.ts');
  assert.match(promptsSrc, /tryExpandPromptTemplate/);

  const slashSrc = read('src/ui/controllers/slashCommands.ts') + read('src/ui/controllers/slashExtensionCommands.ts');
  assert.match(slashSrc, /\['skills'/);
  assert.match(slashSrc, /\['prompts'/);
  assert.match(slashSrc, /\.studio_companion\/extensions\/mcps\/mcp\.json/);

  const pipeSrc = read('src/ui/controllers/userMessagePipeline.ts') + read('src/ui/controllers/turnContextBuilder.ts');
  assert.match(pipeSrc, /tryExpandPromptTemplate/);
  assert.match(pipeSrc, /resolveSkillsForPrompt/);

  assert.equal(fs.existsSync(path.resolve('.studio_companion/extensions/skills/clean-code/SKILL.md')), true);
  assert.equal(fs.existsSync(path.resolve('.studio_companion/extensions/skills/test-first/SKILL.md')), true);
  const mcpJson = JSON.parse(read('.studio_companion/extensions/mcps/mcp.json'));
  assert.ok(mcpJson.mcpServers['hello-local']);
  assert.ok(mcpJson.mcpServers.filesystem);
  assert.equal(fs.existsSync(path.resolve('.studio_companion/extensions/mcps/hello-server.mjs')), true);
});
