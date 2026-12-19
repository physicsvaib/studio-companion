import { defaultToolRegistry, RegisteredTool } from '../../tools/registry';
import { logInfo, logWarn } from '../../core/logging/logger';
import { connectHttpMcp, connectStdioMcp } from './mcpStdioClient';
import { McpClientHandle, McpPromptInfo, McpResourceInfo, McpServerConfig, McpServerStatus } from './mcpTypes';

const safeSlug = (s: string) => s.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '');

export async function connectMcpServer(
  name: string,
  srv: McpServerConfig,
  root: string | null,
  clients: Map<string, McpClientHandle>,
  prompts: Map<string, McpPromptInfo[]>,
  resources: Map<string, McpResourceInfo[]>
): Promise<McpServerStatus> {
  const transport: 'stdio' | 'http' = srv.url ? 'http' : 'stdio';
  const packId = `mcp:${name}`;
  try {
    const handle = srv.url ? await connectHttpMcp(srv) : await connectStdioMcp(srv, root ?? undefined);
    clients.set(name, handle);
    const [remoteTools, remotePrompts, remoteResources] = await Promise.all([
      handle.listTools(),
      handle.listPrompts?.() ?? Promise.resolve([]),
      handle.listResources?.() ?? Promise.resolve([]),
    ]);
    prompts.set(name, remotePrompts);
    resources.set(name, remoteResources);
    const tools: RegisteredTool[] = remoteTools.map((rt) => {
      const readOnly = Boolean(rt.annotations?.readOnlyHint) || Boolean(srv.autoApprove);
      return {
        schema: {
          type: 'function',
          function: { name: `mcp__${safeSlug(name)}__${safeSlug(rt.name)}`, description: `[MCP:${name}] ${rt.description || rt.name}`, parameters: rt.inputSchema || { type: 'object', properties: {} } },
        },
        mutating: !readOnly, category: 'extension', capability: readOnly ? 'mcp:read' : 'mcp:write', packId, mcpServer: name,
        handler: async (args) => ({ output: await handle.callTool(rt.name, args), mutated: !readOnly }),
      };
    });
    defaultToolRegistry.registerPack({ id: packId, tools });
    logInfo('MCP', `Connected "${name}" (${tools.length} tools, ${remotePrompts.length} prompts, ${remoteResources.length} resources)`);
    return { name, transport, connected: true, toolCount: tools.length, promptCount: remotePrompts.length, resourceCount: remoteResources.length };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logWarn('MCP', `Failed connecting "${name}"`, err);
    return { name, transport, connected: false, toolCount: 0, error: msg };
  }
}
