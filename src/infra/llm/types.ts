export type AgentMode = 'manual' | 'auto' | 'readonly' | 'express' | 'harness' | 'probe' | 'udd' | `pipeline:${string}`;
export type MethodologyMode = 'standard' | 'tdd' | 'bdd' | 'ddd' | 'hdd';

export interface InteractiveDoubt {
  title: string;
  question: string;
  options: string[];
  assumptions: string[];
  placeholder?: string;
}

export interface LMStudioModel {
  id: string;
  key?: string;
  type?: string;
  publisher?: string;
  arch?: string;
  quantization?: string;
  vision?: boolean;
  state: 'loaded' | 'not-loaded';
  max_context_length: number | null;
  active_context_length: number | null;
  instance_id?: string;
}

export interface ToolCallFunction {
  name: string;
  arguments: string;
}

export interface ToolCall {
  id: string;
  type: 'function';
  function: ToolCallFunction;
}

export type ChatContentPart =
  | { type: 'text'; text: string }
  | { type: 'image_url'; image_url: { url: string } };

export interface AttachedImageInfo {
  id: string;
  name: string;
  mimeType: string;
  dataUrl: string;
  estimatedTokens: number;
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string | ChatContentPart[] | null;
  tool_calls?: ToolCall[];
  tool_call_id?: string;
  name?: string;
}

export function getMessageTextContent(content: ChatMessage['content']): string {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content
    .map((part) => (part.type === 'text' ? part.text : '[Image]'))
    .join('\n');
}

export interface ToolDefinition {
  type: 'function';
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
}

export interface TokenUsage {
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
  tokensPerSec?: number;
}
