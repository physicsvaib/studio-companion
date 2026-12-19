import { AgentMode, ChatMessage, MethodologyMode, ToolDefinition } from '../../infra/llm/types';
import { ActivePersona } from '../../personas/personas';
import { isMutatingTool } from '../../tools/tools';
import { buildSystemPrompt } from '../context/systemPrompt';

const MUTATING_BASE_TOOLS = ['create_file', 'edit_file', 'replace_lines', 'run_terminal', 'run_tests'];

export function syncLiveModeInLoop(opts: {
  nextMode: AgentMode | undefined;
  activeMode: AgentMode;
  methodology: MethodologyMode;
  persona: ActivePersona | null | undefined;
  gitAvailable: boolean;
  disableTools: boolean;
  granularity: 1 | 2 | 3;
  allowedToolMap: Map<string, ToolDefinition>;
  loadedToolNames: Set<string>;
  messages: ChatMessage[];
}): AgentMode {
  const { nextMode, activeMode } = opts;
  if (!nextMode || nextMode === activeMode) return activeMode;
  opts.messages[0] = buildSystemPrompt(nextMode, opts.methodology, opts.persona, opts.gitAvailable, opts.disableTools, opts.granularity);
  if (nextMode === 'readonly') {
    for (const name of Array.from(opts.loadedToolNames)) {
      if (isMutatingTool(name)) opts.loadedToolNames.delete(name);
    }
    return nextMode;
  }
  for (const name of MUTATING_BASE_TOOLS) {
    if (opts.allowedToolMap.has(name)) opts.loadedToolNames.add(name);
  }
  return nextMode;
}
