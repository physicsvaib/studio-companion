import { PersonaToolPolicy, checkPersonaToolPolicy } from '../personas/personaPolicy';
import { StageSandboxPolicy } from './pipelineTypes';

const ALL_TOOL_NAMES = [
  'list_files', 'read_file', 'read_range', 'search_text', 'get_symbols',
  'find_references', 'get_definition', 'detect_test_runner', 'run_tests', 'check_build',
  'create_file', 'edit_file', 'replace_lines', 'run_terminal', 'verify_command',
  'git_status', 'git_diff', 'git_log', 'git_commit', 'git_push',
];

const MUTATING_TOOL_SET = new Set([
  'create_file', 'edit_file', 'replace_lines', 'run_terminal', 'verify_command', 'git_commit', 'git_push',
]);

function intersectLists(a?: string[], b?: string[]): string[] | undefined {
  if (!a?.length) return b?.length ? [...b] : undefined;
  if (!b?.length) return [...a];
  const bSet = new Set(b);
  return a.filter((x) => bSet.has(x));
}

export function mergeStageSandboxPolicy(
  personaPolicy?: PersonaToolPolicy,
  sandbox?: StageSandboxPolicy
): PersonaToolPolicy | undefined {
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

export function checkStageSandboxPolicy(
  stageId: string,
  sandbox: StageSandboxPolicy | undefined,
  personaPolicy: PersonaToolPolicy | undefined,
  toolName: string,
  args: Record<string, unknown>
): string | null {
  const merged = mergeStageSandboxPolicy(personaPolicy, sandbox);
  if (!merged) return null;
  return checkPersonaToolPolicy(stageId, merged, toolName, args);
}
