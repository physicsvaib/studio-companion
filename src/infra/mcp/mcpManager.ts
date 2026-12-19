import { getActiveWorkspaceRootPath } from '../storage/workspaceRoot';
import { getMcpConfigPath } from '../storage/companionPaths';
import { defaultToolRegistry } from '../../tools/registry';
import { McpClientHandle, McpConfigFile, McpPromptInfo, McpResourceInfo, McpServerStatus } from './mcpTypes';
import { ensureMcpConfigFiles, readMcpConfigFile } from './mcpStarterTemplates';
import { connectMcpServer } from './mcpConnector';

const STARTER_MCP = {
  mcpServers: {
    'hello-local': { command: 'node', args: ['.studio_companion/extensions/mcps/hello-server.mjs'], autoApprove: true, disabled: true },
    filesystem: { command: 'npx', args: ['-y', '@modelcontextprotocol/server-filesystem', '.'], disabled: true },
  },
};

export class McpManager {
  private readonly clients = new Map<string, McpClientHandle>();
  private readonly prompts = new Map<string, McpPromptInfo[]>();
  private readonly resources = new Map<string, McpResourceInfo[]>();
  private statuses: McpServerStatus[] = [];

  private getRoot(): string | null { return getActiveWorkspaceRootPath() || null; }

  public async ensureConfigFile(): Promise<string | null> {
    const root = this.getRoot();
    if (!root) return null;
    await ensureMcpConfigFiles(root, STARTER_MCP);
    return getMcpConfigPath(root);
  }

  public readConfig(): McpConfigFile {
    const root = this.getRoot();
    return root ? readMcpConfigFile(root) : {};
  }

  public async refreshAll(): Promise<McpServerStatus[]> {
    this.dispose();
    const root = this.getRoot();
    const servers = this.readConfig().mcpServers ?? {};
    const nextStatuses: McpServerStatus[] = [];
    for (const [name, srv] of Object.entries(servers)) {
      if (!srv || srv.disabled) continue;
      nextStatuses.push(await connectMcpServer(name, srv, root, this.clients, this.prompts, this.resources));
    }
    this.statuses = nextStatuses;
    return nextStatuses;
  }

  public listStatus(): McpServerStatus[] { return [...this.statuses]; }

  public listPrompts(): Array<{ server: string; prompt: McpPromptInfo }> {
    return Array.from(this.prompts.entries()).flatMap(([server, list]) => list.map((prompt) => ({ server, prompt })));
  }

  public listResources(): Array<{ server: string; resource: McpResourceInfo }> {
    return Array.from(this.resources.entries()).flatMap(([server, list]) => list.map((resource) => ({ server, resource })));
  }

  public async getPrompt(server: string, name: string, args?: Record<string, string>): Promise<string | null> {
    const client = this.clients.get(server);
    return client?.getPrompt ? client.getPrompt(name, args) : null;
  }

  public async readResource(server: string, uri: string): Promise<string | null> {
    const client = this.clients.get(server);
    return client?.readResource ? client.readResource(uri) : null;
  }

  public dispose(): void {
    for (const [name, client] of this.clients.entries()) {
      defaultToolRegistry.unregisterPack(`mcp:${name}`);
      client.dispose();
    }
    this.clients.clear();
    this.prompts.clear();
    this.resources.clear();
  }
}

export const defaultMcpManager = new McpManager();
