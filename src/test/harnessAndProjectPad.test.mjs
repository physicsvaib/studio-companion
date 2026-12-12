import test from 'node:test';
import assert from 'node:assert/strict';

function matchesGlobPattern(relPath, pattern) {
  const normPath = relPath.replace(/\\/g, '/').replace(/^\.\//, '');
  const normPat = pattern.trim().replace(/\\/g, '/').replace(/^\.\//, '');
  if (!normPat) return false;
  if (normPat === '*' || normPat === '**' || normPat === '**/*') return true;
  const escaped = normPat
    .replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replace(/\*\*\//g, '(?:.+/)?')
    .replace(/\*\*/g, '.*')
    .replace(/\*/g, '[^/]*');
  return new RegExp(`^${escaped}$`, 'i').test(normPath);
}

function checkPersonaToolPolicy(personaId, policy, toolName, args) {
  if (!policy) return null;
  if (policy.tools?.length && toolName !== 'load_tools' && !policy.tools.includes(toolName)) {
    return `Blocked by #${personaId} policy: tool "${toolName}"`;
  }
  if (['create_file', 'edit_file', 'replace_lines'].includes(toolName) && policy.writablePaths) {
    if (!policy.writablePaths.some((p) => matchesGlobPattern(String(args.path || ''), p))) {
      return `Blocked by #${personaId} policy: cannot write "${args.path}"`;
    }
  }
  if (['read_file', 'get_symbols'].includes(toolName) && policy.readablePaths) {
    if (!policy.readablePaths.some((p) => matchesGlobPattern(String(args.path || ''), p))) {
      return `Blocked by #${personaId} policy: cannot read "${args.path}"`;
    }
  }
  if (toolName === 'run_terminal' && policy.terminalAllowlist?.length) {
    const cmd = String(args.command || '').trim();
    if (!policy.terminalAllowlist.some((prefix) => cmd.startsWith(prefix))) {
      return `Blocked by #${personaId} policy: command "${cmd}"`;
    }
  }
  return null;
}

test('personaPolicy blocks product_manager from reading or editing src/ code', () => {
  const pmPolicy = {
    tools: ['create_file', 'edit_file', 'read_file'],
    readablePaths: ['.studio_companion/harness_scratch_pad/**'],
    writablePaths: ['.studio_companion/harness_scratch_pad/**'],
  };
  assert.ok(checkPersonaToolPolicy('product_manager', pmPolicy, 'read_file', { path: 'src/agent/loop.ts' }));
  assert.ok(checkPersonaToolPolicy('product_manager', pmPolicy, 'run_terminal', { command: 'ls' }));
  assert.equal(checkPersonaToolPolicy('product_manager', pmPolicy, 'create_file', { path: '.studio_companion/harness_scratch_pad/01_prd.md' }), null);
});

test('personaPolicy isolates unit_tester to tests/ and allowlisted test commands', () => {
  const testerPolicy = {
    tools: ['read_file', 'create_file', 'edit_file', 'run_terminal'],
    readablePaths: ['.studio_companion/harness_scratch_pad/**', 'tests/**', 'src/test/**'],
    writablePaths: ['tests/**', 'src/test/**', '.studio_companion/harness_scratch_pad/**'],
    terminalAllowlist: ['npm test', 'pytest'],
  };
  assert.ok(checkPersonaToolPolicy('unit_tester', testerPolicy, 'read_file', { path: 'src/agent/loop.ts' }));
  assert.ok(checkPersonaToolPolicy('unit_tester', testerPolicy, 'run_terminal', { command: 'rm -rf src' }));
  assert.equal(checkPersonaToolPolicy('unit_tester', testerPolicy, 'create_file', { path: 'tests/auth.test.ts' }), null);
  assert.equal(checkPersonaToolPolicy('unit_tester', testerPolicy, 'run_terminal', { command: 'npm test' }), null);
});

test('harness dev ticket json block parses cleanly', () => {
  const raw = '```json\n{"dev_tickets":[{"personaId":"backend_python","title":"Add API","targetFiles":["api/app.py"]}]}\n```';
  const match = raw.match(/```json\s*([\s\S]*?)```/i);
  const parsed = JSON.parse(match[1]);
  assert.equal(parsed.dev_tickets[0].personaId, 'backend_python');
  assert.equal(parsed.dev_tickets[0].targetFiles[0], 'api/app.py');
});
