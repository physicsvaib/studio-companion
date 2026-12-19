import { McpClientHandle, McpPromptInfo, McpRemoteTool, McpResourceInfo } from './mcpTypes';

export interface JsonRpcResponse {
  id?: number;
  result?: unknown;
  error?: { code?: number; message?: string };
}

export type RpcRequestFn = (method: string, params?: Record<string, unknown>, timeoutMs?: number) => Promise<unknown>;

export function formatMcpCallResult(res: unknown): string {
  const obj = (res || {}) as { content?: Array<{ type?: string; text?: string }>; isError?: boolean };
  const parts = Array.isArray(obj.content)
    ? obj.content.map((c) => (typeof c?.text === 'string' ? c.text : JSON.stringify(c))).filter(Boolean)
    : [];
  const text = parts.join('\n') || JSON.stringify(res ?? {});
  return obj.isError ? `Tool error: ${text}` : text;
}

export function formatMcpPromptResult(res: unknown): string {
  const obj = (res || {}) as { messages?: Array<{ role?: string; content?: { text?: string } | Array<{ text?: string }> }> };
  if (!Array.isArray(obj.messages)) return JSON.stringify(res ?? {});
  return obj.messages.map((m) => {
    const c = Array.isArray(m.content) ? m.content.map((p) => p.text || '').join('\n') : (m.content?.text || '');
    return `[${m.role || 'user'}] ${c}`;
  }).join('\n\n');
}

export function formatMcpResourceResult(res: unknown): string {
  const obj = (res || {}) as { contents?: Array<{ uri?: string; text?: string; blob?: string }> };
  if (!Array.isArray(obj.contents)) return JSON.stringify(res ?? {});
  return obj.contents.map((c) => c.text ?? (c.blob ? `[binary ${c.blob.length} bytes]` : '')).filter(Boolean).join('\n');
}

export function buildMcpClientHandle(request: RpcRequestFn, dispose: () => void): McpClientHandle {
  return {
    async listTools(): Promise<McpRemoteTool[]> {
      const res = (await request('tools/list')) as { tools?: McpRemoteTool[] };
      return Array.isArray(res?.tools) ? res.tools : [];
    },
    async callTool(name: string, args: Record<string, unknown>): Promise<string> {
      return formatMcpCallResult(await request('tools/call', { name, arguments: args }, 45000));
    },
    async listPrompts(): Promise<McpPromptInfo[]> {
      try { const r = (await request('prompts/list', {}, 6000)) as { prompts?: McpPromptInfo[] }; return Array.isArray(r?.prompts) ? r.prompts : []; }
      catch { return []; }
    },
    async getPrompt(name: string, args?: Record<string, string>): Promise<string> {
      return formatMcpPromptResult(await request('prompts/get', { name, arguments: args ?? {} }, 15000));
    },
    async listResources(): Promise<McpResourceInfo[]> {
      try { const r = (await request('resources/list', {}, 6000)) as { resources?: McpResourceInfo[] }; return Array.isArray(r?.resources) ? r.resources : []; }
      catch { return []; }
    },
    async readResource(uri: string): Promise<string> {
      return formatMcpResourceResult(await request('resources/read', { uri }, 15000));
    },
    dispose,
  };
}

export type { McpClientHandle, McpPromptInfo, McpRemoteTool, McpResourceInfo };
