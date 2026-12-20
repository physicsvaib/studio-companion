import { AgentMode, ToolCall } from '../../../infra/llm/types';

export function isPeerMode(mode: AgentMode | string): boolean {
  return mode === 'udd';
}

function readArg(rawArgs: string, keys: string[]): string {
  try {
    const obj = JSON.parse(rawArgs || '{}') as Record<string, unknown>;
    for (const k of keys) {
      const val = obj[k];
      if (typeof val === 'string' && val.trim()) return val.trim();
    }
    return '';
  } catch (err) {
    void err;
    return '';
  }
}

export function formatPeerToolCommentary(toolName: string, rawArgs: string): string {
  const target = readArg(rawArgs, ['path', 'filePath', 'file_path', 'relPath']);
  const query = readArg(rawArgs, ['query', 'pattern']);
  const cmd = readArg(rawArgs, ['command', 'cmd']);
  switch (toolName) {
    case 'read_file': return target ? `Peeking at \`${target}\` to see how things fit together...` : 'Reading the relevant file to get context...';
    case 'list_files': return 'Scanning the project layout to map out our territory...';
    case 'search_text': return query ? `Hunting for \`${query}\` across the codebase...` : 'Searching the codebase for related logic...';
    case 'edit_file':
    case 'write_file':
    case 'create_file': return target ? `Shaping a small step in \`${target}\` — watch how this piece connects...` : 'Drafting our next small code step...';
    case 'web_search': return query ? `Checking tutorials and docs on \`${query}\`...` : 'Looking up helpful docs and tutorials...';
    case 'fetch_url': return 'Skimming that reference page for the best bits...';
    case 'run_terminal': return cmd ? `Running a quick check (\`${cmd.slice(0, 60)}\`)...` : 'Running a quick verification check...';
    default: return 'Checking one detail behind the scenes...';
  }
}

export function createPeerToolFilter(mode: AgentMode, post: (msg: unknown) => void, uiMessages: Array<Record<string, unknown>>) {
  const peer = isPeerMode(mode);
  const hidden = new Set<string>();
  return {
    onStart: (call: ToolCall, requiresApproval: boolean) => {
      if (!peer) return false;
      const commentary = formatPeerToolCommentary(call.function.name, call.function.arguments || '{}');
      uiMessages.push({ type: 'info', text: commentary });
      post({ type: 'info', message: commentary });
      if (!requiresApproval) {
        hidden.add(call.id);
        return true;
      }
      return false;
    },
    isHidden: (callId: string) => peer && hidden.has(callId),
    clearHidden: (callId: string) => hidden.delete(callId),
  };
}
