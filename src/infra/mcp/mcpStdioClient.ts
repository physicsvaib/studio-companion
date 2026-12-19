import { McpClientHandle, McpPromptInfo, McpRemoteTool, McpResourceInfo, McpServerConfig } from './mcpTypes';
import { formatMcpCallResult, formatMcpPromptResult, formatMcpResourceResult } from './mcpClientHandle';
import { createStdioRpcTransport } from './mcpStdioTransport';

export { connectHttpMcp } from './mcpHttpClient';

export async function connectStdioMcp(cfg: McpServerConfig, cwd?: string): Promise<McpClientHandle> {
  const { request, dispose } = await createStdioRpcTransport(cfg, cwd);
  return {
    async listTools(): Promise<McpRemoteTool[]> {
      const res = (await request('tools/list')) as { tools?: McpRemoteTool[] };
      return Array.isArray(res?.tools) ? res.tools : [];
    },
    async callTool(name: string, args: Record<string, unknown>): Promise<string> {
      return formatMcpCallResult(await request('tools/call', { name, arguments: args }, 45000));
    },
    async listPrompts(): Promise<McpPromptInfo[]> {
      try {
        const r = (await request('prompts/list', {}, 6000)) as { prompts?: McpPromptInfo[] };
        return Array.isArray(r?.prompts) ? r.prompts : [];
      } catch {
        return [];
      }
    },
    async getPrompt(name: string, args?: Record<string, string>): Promise<string> {
      return formatMcpPromptResult(await request('prompts/get', { name, arguments: args ?? {} }, 15000));
    },
    async listResources(): Promise<McpResourceInfo[]> {
      try {
        const r = (await request('resources/list', {}, 6000)) as { resources?: McpResourceInfo[] };
        return Array.isArray(r?.resources) ? r.resources : [];
      } catch {
        return [];
      }
    },
    async readResource(uri: string): Promise<string> {
      return formatMcpResourceResult(await request('resources/read', { uri }, 15000));
    },
    dispose,
  };
}
