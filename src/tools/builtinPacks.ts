import { ToolDefinition } from '../infra/llm/types';
import { ALL_TOOLS, isMutatingTool as schemaIsMutating } from './toolSchemas';
import { ToolExecutionContext, ToolExecutionResult, ToolPack, ToolRegistry, defaultToolRegistry } from './registry';

let initialized = false;

export type NamedToolExecutor = (
  name: string,
  args: Record<string, unknown>,
  ctx?: ToolExecutionContext
) => Promise<ToolExecutionResult>;

export function ensureBuiltinToolPacks(
  executeFallback: NamedToolExecutor,
  registry: ToolRegistry = defaultToolRegistry
): void {
  if (initialized && registry === defaultToolRegistry) return;
  const categorize = (name: string): 'fs' | 'git' | 'terminal' | 'analysis' => {
    if (name.startsWith('git_')) return 'git';
    if (name === 'run_terminal' || name === 'run_tests' || name === 'check_build' || name === 'detect_test_runner') return 'terminal';
    if (name === 'search_text' || name === 'get_diagnostics' || name === 'get_symbols' || name === 'find_references' || name === 'get_definition' || name === 'web_search' || name === 'fetch_url') return 'analysis';
    return 'fs';
  };
  const pack: ToolPack = {
    id: 'builtin:core',
    tools: (ALL_TOOLS as ToolDefinition[]).map((schema) => {
      const toolName = schema.function.name;
      return {
        schema,
        mutating: schemaIsMutating(toolName),
        category: categorize(toolName),
        handler: (args, ctx) => executeFallback(toolName, args, ctx),
      };
    }),
  };
  for (const t of pack.tools) {
    if (!registry.has(t.schema.function.name)) registry.register(t);
  }
  if (registry === defaultToolRegistry) initialized = true;
}
