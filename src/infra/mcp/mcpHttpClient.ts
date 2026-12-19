import { McpClientHandle, McpServerConfig } from './mcpTypes';
import { JsonRpcResponse, buildMcpClientHandle } from './mcpClientHandle';

export async function connectHttpMcp(cfg: McpServerConfig): Promise<McpClientHandle> {
  if (!cfg.url) throw new Error('MCP http server missing url.');
  const url = cfg.url;
  let nextId = 1;
  const rpc = async (method: string, params?: Record<string, unknown>): Promise<unknown> => {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', ...(cfg.headers ?? {}) },
      body: JSON.stringify({ jsonrpc: '2.0', id: nextId++, method, params: params ?? {} }),
    });
    if (!res.ok) throw new Error(`MCP HTTP ${res.status}`);
    const json = (await res.json()) as JsonRpcResponse;
    if (json.error) throw new Error(json.error.message || 'MCP HTTP error');
    return json.result;
  };
  await rpc('initialize', { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'studio-companion', version: '0.13.8' } });
  return buildMcpClientHandle(rpc, () => undefined);
}
