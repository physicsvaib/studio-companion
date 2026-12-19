import { ChatMessage } from './types';
import { ReasoningControlMode, ReasoningEffort } from '../../core/config/contextConfigTypes';

export type LocalProvider = 'auto' | 'lmstudio' | 'ollama' | 'vllm' | 'llamacpp' | 'openai-compatible';
export type ResolvedProvider = Exclude<LocalProvider, 'auto'>;

export function applyProviderReasoning(
  body: Record<string, unknown>,
  messages: ChatMessage[],
  provider: ResolvedProvider,
  effort?: ReasoningEffort,
  control: ReasoningControlMode = 'auto'
): ChatMessage[] {
  if (!effort || control === 'off') return messages;
  if (control === 'api_effort' || control === 'auto') {
    body.reasoning_effort = effort;
    if (provider === 'vllm' || provider === 'llamacpp' || (provider === 'lmstudio' && effort === 'none')) {
      body.chat_template_kwargs = { enable_thinking: effort !== 'none' };
    }
    if (provider === 'ollama') body.think = effort !== 'none';
  }
  const tag = control === 'qwen_no_think'
    ? (effort === 'none' ? '/no_think' : effort === 'high' ? '/think' : '')
    : '';
  if (!tag) return messages;
  const idx = [...messages].reverse().findIndex((m) => m.role === 'user');
  if (idx < 0) return messages;
  const targetIdx = messages.length - 1 - idx;
  const target = messages[targetIdx];
  const copy = messages.slice();
  if (typeof target.content === 'string') {
    if (!target.content.includes(tag)) copy[targetIdx] = { ...target, content: `${target.content}\n${tag}` };
    return copy;
  }
  if (Array.isArray(target.content)) {
    copy[targetIdx] = {
      ...target,
      content: target.content.map((p, i) => (i === 0 && p.type === 'text' && !p.text.includes(tag) ? { ...p, text: `${p.text}\n${tag}` } : p)),
    };
  }
  return copy;
}
