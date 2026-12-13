import { ToolDefinition } from '../infra/llm/types';

export const PRO_TOOLS: ToolDefinition[] = [
  {
    type: 'function',
    function: {
      name: 'detect_test_runner',
      description: 'Detect project stack, test runner, and build check command in workspace root or a subdirectory.',
      parameters: {
        type: 'object',
        properties: {
          subdir: { type: 'string', description: 'Optional relative subdirectory (e.g. "tictactoe").' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'run_tests',
      description: 'Run project tests in workspace root or subdir and return compact parsed pass/fail counts and failure lines.',
      parameters: {
        type: 'object',
        properties: {
          subdir: { type: 'string', description: 'Optional relative subdirectory (e.g. "tictactoe").' },
          filter: { type: 'string', description: 'Optional test name/filter.' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'check_build',
      description: 'Run fast compiler/typecheck (cargo check, tsc --noEmit, go vet) in workspace root or subdir.',
      parameters: {
        type: 'object',
        properties: {
          subdir: { type: 'string', description: 'Optional relative subdirectory (e.g. "tictactoe").' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'read_range',
      description: 'Read an exact 1-indexed line range (up to 200 lines) from a workspace file with line numbers.',
      parameters: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'Workspace-relative file path.' },
          startLine: { type: 'number', description: '1-indexed start line.' },
          endLine: { type: 'number', description: '1-indexed end line.' },
        },
        required: ['path', 'startLine', 'endLine'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'find_references',
      description: 'Use VS Code LSP to find all workspace references to a symbol at a file and 1-indexed line.',
      parameters: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'Workspace-relative file path.' },
          line: { type: 'number', description: '1-indexed line number.' },
          symbol: { type: 'string', description: 'Optional symbol name on that line.' },
        },
        required: ['path', 'line'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_definition',
      description: 'Use VS Code LSP to jump to the definition of a symbol at a file and 1-indexed line.',
      parameters: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'Workspace-relative file path.' },
          line: { type: 'number', description: '1-indexed line number.' },
          symbol: { type: 'string', description: 'Optional symbol name on that line.' },
        },
        required: ['path', 'line'],
      },
    },
  },
];
