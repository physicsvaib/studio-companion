import test from 'node:test';
import assert from 'node:assert/strict';

const ALL_TOOL_NAMES = [
  'list_files', 'read_file', 'read_range', 'search_text', 'get_symbols',
  'find_references', 'get_definition', 'detect_test_runner', 'run_tests', 'check_build',
  'create_file', 'edit_file', 'replace_lines', 'run_terminal', 'verify_command',
  'git_status', 'git_diff', 'git_log', 'git_commit', 'git_push',
];

const MUTATING_TOOL_SET = new Set([
  'create_file', 'edit_file', 'replace_lines', 'run_terminal', 'verify_command', 'git_commit', 'git_push',
]);

function intersectLists(a, b) {
  if (!a?.length) return b?.length ? [...b] : undefined;
  if (!b?.length) return [...a];
  const bSet = new Set(b);
  return a.filter((x) => bSet.has(x));
}

function mergeStageSandboxPolicy(personaPolicy, sandbox) {
  if (!personaPolicy && !sandbox) return undefined;
  const blocked = new Set(sandbox?.blockedTools || []);
  if (sandbox?.allowTerminal === false) {
    blocked.add('run_terminal');
    blocked.add('verify_command');
  }
  if (sandbox?.readOnly) {
    for (const t of MUTATING_TOOL_SET) blocked.add(t);
  }
  let tools = intersectLists(personaPolicy?.tools, sandbox?.tools);
  if (blocked.size > 0) {
    const base = tools ?? ALL_TOOL_NAMES;
    tools = base.filter((t) => !blocked.has(t));
  }
  return {
    tools,
    readablePaths: sandbox?.readablePaths?.length ? sandbox.readablePaths : personaPolicy?.readablePaths,
    writablePaths: sandbox?.writablePaths?.length ? sandbox.writablePaths : personaPolicy?.writablePaths,
    terminalAllowlist: sandbox?.terminalAllowlist?.length ? sandbox.terminalAllowlist : personaPolicy?.terminalAllowlist,
  };
}

test('mergeStageSandboxPolicy enforces readOnly and allowTerminal=false', () => {
  const merged = mergeStageSandboxPolicy(undefined, { readOnly: true, allowTerminal: false });
  assert.equal(merged.tools.includes('read_file'), true);
  assert.equal(merged.tools.includes('edit_file'), false);
  assert.equal(merged.tools.includes('run_terminal'), false);
  assert.equal(merged.tools.includes('verify_command'), false);
});

test('mergeStageSandboxPolicy intersects persona tools with stage sandbox tools and blockedTools', () => {
  const merged = mergeStageSandboxPolicy(
    { tools: ['read_file', 'edit_file', 'run_terminal'], writablePaths: ['src/**'] },
    { tools: ['read_file', 'edit_file'], blockedTools: ['edit_file'], writablePaths: ['tests/**'] }
  );
  assert.deepEqual(merged.tools, ['read_file']);
  assert.deepEqual(merged.writablePaths, ['tests/**']);
});
