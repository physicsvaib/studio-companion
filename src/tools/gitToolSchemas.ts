import { ToolDefinition } from '../infra/llm/types';

export const GIT_TOOLS: ToolDefinition[] = [
  {
    type: 'function',
    function: {
      name: 'git_status',
      description: 'Show current git branch and working tree status.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'git_diff',
      description: 'Show git diff for unstaged or staged changes.',
      parameters: {
        type: 'object',
        properties: {
          staged: { type: 'boolean', description: 'Show staged diff (--staged).' },
          path: { type: 'string', description: 'Optional workspace-relative file path.' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'git_log',
      description: 'Show recent git commits.',
      parameters: {
        type: 'object',
        properties: {
          limit: { type: 'number', description: 'Number of commits (default 10).' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'git_create_branch',
      description: 'Create and checkout a new git branch (e.g. express/feature-name).',
      parameters: {
        type: 'object',
        properties: {
          branch: { type: 'string', description: 'New branch name.' },
        },
        required: ['branch'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'git_commit',
      description: 'Stage changes and create a git commit on the current branch.',
      parameters: {
        type: 'object',
        properties: {
          message: { type: 'string', description: 'Commit message.' },
          files: {
            type: 'array',
            items: { type: 'string' },
            description: 'Optional specific files to stage; defaults to all changes (-A).',
          },
        },
        required: ['message'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'git_push',
      description: 'Push the current branch to origin (always requires human approval).',
      parameters: {
        type: 'object',
        properties: {
          remote: { type: 'string', description: 'Remote name (default origin).' },
          branch: { type: 'string', description: 'Optional branch name (defaults to current branch).' },
        },
      },
    },
  },
];
