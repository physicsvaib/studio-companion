import { ToolDefinition } from '../infra/llm/types';

export const CORE_READ_TOOLS: ToolDefinition[] = [
  {
    type: 'function',
    function: {
      name: 'list_files',
      description: 'List files in the workspace matching an optional glob pattern.',
      parameters: {
        type: 'object',
        properties: {
          glob: { type: 'string', description: 'Glob pattern, e.g. "**/*.py" or "src/**". Defaults to "**/*".' },
          limit: { type: 'number', description: 'Max files to return (default 100).' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'read_file',
      description: 'Read a file from the workspace by relative path with 1-based line numbers.',
      parameters: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'Workspace-relative file path.' },
          startLine: { type: 'number', description: 'Optional 1-based start line.' },
          endLine: { type: 'number', description: 'Optional 1-based end line.' },
        },
        required: ['path'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_symbols',
      description: 'Get classes, functions, and symbols in a workspace file with line ranges.',
      parameters: {
        type: 'object',
        properties: { path: { type: 'string', description: 'Workspace-relative file path.' } },
        required: ['path'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'search_text',
      description: 'Search for a text substring across workspace files.',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Text to search for.' },
          glob: { type: 'string', description: 'Optional file glob filter, e.g. "**/*.ts".' },
        },
        required: ['query'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_diagnostics',
      description: 'Get compiler/linter errors and warnings from VS Code for a file or the whole workspace.',
      parameters: {
        type: 'object',
        properties: { path: { type: 'string', description: 'Optional workspace-relative file path.' } },
      },
    },
  },
];
