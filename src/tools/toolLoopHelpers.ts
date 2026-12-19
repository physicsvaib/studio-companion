import { ChatMessage, ToolCall, ToolDefinition } from '../infra/llm/types';
import type { AgentCallbacks } from '../engine/loop/loop';

export function handleLoadToolsCall(
  tc: ToolCall,
  parsedArgs: Record<string, unknown>,
  allowedToolMap: Map<string, ToolDefinition>,
  allToolNames: Set<string>,
  loadedToolNames: Set<string>,
  callbacks: AgentCallbacks,
): ChatMessage {
  callbacks.onStatus('Loading requested tool schemas...');
  callbacks.onToolStart(tc, false);
  const rawList = Array.isArray(parsedArgs.tools) ? parsedArgs.tools : typeof parsedArgs.tools === 'string' ? [parsedArgs.tools] : [];
  const loadedNow: string[] = [];
  const blockedNow: string[] = [];
  const unknownNow: string[] = [];
  for (const item of rawList) {
    const name = String(item || '').trim();
    if (!name) continue;
    if (allowedToolMap.has(name)) {
      loadedToolNames.add(name);
      loadedNow.push(name);
    } else if (allToolNames.has(name)) blockedNow.push(name);
    else unknownNow.push(name);
  }
  const parts: string[] = [];
  if (loadedNow.length) parts.push(`Loaded full schemas for: ${loadedNow.join(', ')}. You can now call them directly.`);
  if (blockedNow.length) parts.push(`Blocked by current mode/persona policy: ${blockedNow.join(', ')}.`);
  if (unknownNow.length) parts.push(`Unknown tool(s): ${unknownNow.join(', ')}.`);
  const out = parts.join(' ') || 'No valid tool names provided.';
  callbacks.onToolFinish(tc.id, out);
  return { role: 'tool', tool_call_id: tc.id, name: tc.function.name, content: out };
}
