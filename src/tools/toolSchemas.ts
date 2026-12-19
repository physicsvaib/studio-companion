import { ToolDefinition } from '../infra/llm/types';
import { CORE_TOOLS } from './coreToolSchemas';
import { GIT_TOOLS } from './gitToolSchemas';
import { defaultToolRegistry } from './registry';
import { PRO_TOOLS } from './proToolSchemas';
import { WEB_TOOLS } from './webToolSchemas';

const READ_ONLY_TOOLS = new Set([
  'list_files', 'read_file', 'search_text', 'get_diagnostics', 'get_symbols',
  'git_status', 'git_diff', 'git_log',
  'detect_test_runner', 'read_range', 'find_references', 'get_definition',
  'web_search', 'fetch_url',
]);

const MUTATING_TOOLS = new Set([
  'create_file', 'edit_file', 'replace_lines', 'run_terminal',
  'git_create_branch', 'git_commit', 'git_push',
]);

export function isMutatingTool(name: string): boolean {
  return MUTATING_TOOLS.has(name) || defaultToolRegistry.isMutating(name);
}

export const ALL_TOOLS: ToolDefinition[] = [...CORE_TOOLS, ...PRO_TOOLS, ...GIT_TOOLS, ...WEB_TOOLS];

export const LOAD_TOOLS_DEF: ToolDefinition = {
  type: 'function',
  function: {
    name: 'load_tools',
    description: 'Load full JSON parameter schemas for one or more tools from the Available Tools catalog before calling them.',
    parameters: {
      type: 'object',
      properties: {
        tools: { type: 'array', items: { type: 'string' }, description: 'Exact tool names to load (e.g. ["read_file", "edit_file"]).' },
      },
      required: ['tools'],
    },
  },
};

export function getToolsForMode(
  readOnly: boolean,
  includeGit = true,
  personaTools?: string[]
): ToolDefinition[] {
  const builtin = readOnly ? ALL_TOOLS.filter((t) => READ_ONLY_TOOLS.has(t.function.name)) : ALL_TOOLS;
  const ext = defaultToolRegistry.listExtensionTools(readOnly);
  let base = [...builtin, ...ext];
  if (!includeGit) base = base.filter((t) => !t.function.name.startsWith('git_'));
  if (personaTools && personaTools.length > 0) {
    const allow = new Set(personaTools);
    base = base.filter((t) => allow.has(t.function.name));
  }
  return base;
}

export function getToolCatalogPrompt(
  readOnly: boolean,
  includeGit = true,
  personaTools?: string[]
): string {
  const allowed = getToolsForMode(readOnly, includeGit, personaTools);
  const lines = allowed.map((t) => {
    const fn = t.function;
    const props = (fn.parameters as { properties?: Record<string, unknown>; required?: string[] })?.properties || {};
    const req = new Set((fn.parameters as { required?: string[] })?.required || []);
    const sig = Object.keys(props).map((k) => (req.has(k) ? k : `${k}?`)).join(', ');
    return `- ${fn.name}(${sig}): ${fn.description}`;
  });
  return [
    'Available Tools (schemas are loaded dynamically to save context):',
    'Call load_tools({ tools: ["tool_name", ...] }) first when you need a tool below, then call the loaded tool on the next step.',
    ...lines,
  ].join('\n');
}
