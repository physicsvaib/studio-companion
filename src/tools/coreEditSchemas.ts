import { ToolDefinition } from '../infra/llm/types';

export const CORE_EDIT_TOOLS: ToolDefinition[] = [
  {
    type: 'function',
    function: {
      name: 'create_file',
      description: 'Create or overwrite a file in the workspace.',
      parameters: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'Workspace-relative path for the file.' },
          content: { type: 'string', description: 'Full file content.' },
        },
        required: ['path', 'content'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'edit_file',
      description: 'Replace an exact text block in an existing workspace file.',
      parameters: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'Workspace-relative file path.' },
          oldText: { type: 'string', description: 'Exact existing text to replace.' },
          newText: { type: 'string', description: 'Replacement text.' },
        },
        required: ['path', 'oldText', 'newText'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'replace_lines',
      description: 'Replace a 1-based inclusive line range in an existing file.',
      parameters: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'Workspace-relative file path.' },
          startLine: { type: 'number', description: '1-based start line (inclusive).' },
          endLine: { type: 'number', description: '1-based end line (inclusive).' },
          newText: { type: 'string', description: 'Replacement text for those lines.' },
        },
        required: ['path', 'startLine', 'endLine', 'newText'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'run_terminal',
      description: 'Run a shell command in the open VS Code workspace root directory. Always use workspace-relative paths (e.g. "cd sub && cargo build"); never cd to absolute /home/ or /Users/ paths.',
      parameters: {
        type: 'object',
        properties: {
          command: { type: 'string', description: 'Shell command to execute using workspace-relative paths only.' },
          cwd: { type: 'string', description: 'Optional relative subdirectory inside the workspace root (e.g. "tictactoe" or "packages/app").' },
        },
        required: ['command'],
      },
    },
  },
];
