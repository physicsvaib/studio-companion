import type { SlashItem } from './autocomplete';

export type AgentMode = 'manual' | 'auto' | 'readonly' | 'express' | 'harness' | 'probe' | 'udd';

export interface VsCodeApi {
  postMessage(msg: unknown): void;
}

export interface ModelItem {
  id: string;
  state: 'loaded' | 'not-loaded';
  instance_id?: string;
  active_context_length?: number | null;
  max_context_length?: number | null;
}

export interface SelectionAttachment {
  filePath: string;
  languageId: string;
  startLine: number;
  endLine: number;
  text: string;
}

export interface FileChip {
  id: string;
  filePath: string;
  estimatedTokens: number;
}

export interface ImageChip {
  id: string;
  name: string;
  dataUrl: string;
  estimatedTokens: number;
}

export interface ChangedFileEntry {
  filePath: string;
  added: number;
  removed: number;
  existed: boolean;
  status: 'pending' | 'kept';
}

export const SLASH_COMMANDS: SlashItem[] = [
  { cmd: '/continue', description: 'Resume after a crash, failure, or pause' },
  { cmd: '/clear', description: 'Reset chat, attachments & scratchpad' },
  { cmd: '/compact', description: 'Summarize & compact conversation' },
  { cmd: '/project_read', description: 'Index codebase into .studio_companion/project_pad/' },
  { cmd: '/project_index', description: 'Build file tree index into .studio_companion/scratch_pad/project_index/' },
  { cmd: '/insights ', description: 'Generate file insights for a directory (or workspace root)' },
  { cmd: '/quiz ', description: 'Generate a quiz for a directory (or workspace root)' },
  { cmd: '/facts ', description: 'Generate codebase facts for a directory (or workspace root)' },
  { cmd: '/quality_check ', description: 'Run isolated quality checks on current file or target path' },
  { cmd: '/refactor ', description: 'Run quality check and refactor current file or target path' },
  { cmd: '/persona ', description: 'Pin sticky #persona (or /persona off)' },
  { cmd: '/theme ', description: 'Switch theme (cyberpunk, aurora, sunset, oceanic, synthwave, default)' },
  { cmd: '/mcp', description: 'MCP servers (/mcp, /mcp reload, /mcp init)' },
  { cmd: '/ruleset', description: 'Open .studio_companion/config/ruleset.md' },
  { cmd: '/export', description: 'Export chat transcript to Markdown' },
  { cmd: '/push', description: 'Commit self-made changes & push branch' },
];

export const DEFAULT_PLACEHOLDER = 'Ask anything… (@ files, # persona, / commands)';
export const STEERING_PLACEHOLDER = 'Type steering guidance & press Enter to redirect mid-run...';

export function formatK(n: number): string {
  return n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n);
}
