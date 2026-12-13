import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { getActiveWorkspaceRootPath } from '../storage/workspaceRoot';
import { defaultToolRegistry } from '../../tools/registry';
import { RegisteredTool } from '../../tools/registry';
import { logInfo, logWarn } from '../../core/logging/logger';
import { connectHttpMcp, connectStdioMcp } from './mcpStdioClient';
import { McpClientHandle, McpConfigFile, McpServerStatus } from './mcpTypes';

const MCP_REL = ['.studio_companion', 'config', 'mcp.json'];
const STARTER_MCP = {
  mcpServers: {
    filesystem: {
      command: 'npx',
      args: ['-y', '@modelcontextprotocol/server-filesystem', '.'],
      disabled: true,
    },
  },
};

const safeSlug = (s: string) => s.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '');

export class McpManager implements vscode.Disposable {
  private readonly clients = new Map<string, McpClientHandle>();
  private statuses: McpServerStatus[] = [];

  private getRoot(): string | null {
    return getActiveWorkspaceRootPath() || vscode.workspace.workspaceFolders?.[0]?.uri.fsPath || null;
  }

  public async ensureConfigFile(): Promise<vscode.Uri | null> {
    const root = this.getRoot();
    if (!root) return null;
    const dir = path.join(root, '.studio_companion', 'config');
    const full = path.join(root, ...MCP_REL);
    await fs.promises.mkdir(dir, { recursive: true });
    if (!fs.existsSync(full)) {
      await fs.promises.writeFile(full, JSON.stringify(STARTER_MCP, null, 2) + '\n', 'utf8');
    }
    return vscode.Uri.file(full);
  }

  public readConfig(): McpConfigFile {
    const root = this.getRoot();
    if (!root) return {};
    const full = path.join(root, ...MCP_REL);
    try {
      if (!fs.existsSync(full)) return {};
      return JSON.parse(fs.readFileSync(full, 'utf8')) as McpConfigFile;
    } catch (err) {
      logWarn('MCP', 'Invalid .studio_companion/config/mcp.json', err);
      return {};
    }
  }

  public async refreshAll(): Promise<McpServerStatus[]> {
    this.dispose();
    const root = this.getRoot();
    const cfg = this.readConfig();
    const servers = cfg.mcpServers ?? {};
    const nextStatuses: McpServerStatus[] = [];

    for (const [name, srv] of Object.entries(servers)) {
      if (!srv || srv.disabled) continue;
      const transport: 'stdio' | 'http' = srv.url ? 'http' : 'stdio';
      const packId = `mcp:${name}`;
      try {
        const handle = srv.url ? await connectHttpMcp(srv) : await connectStdioMcp(srv, root ?? undefined);
        this.clients.set(name, handle);
        const remoteTools = await handle.listTools();
        const tools: RegisteredTool[] = remoteTools.map((rt) => {
          const readOnly = Boolean(rt.annotations?.readOnlyHint) || Boolean(srv.autoApprove);
          return {
            schema: {
              type: 'function',
              function: {
                name: `mcp__${safeSlug(name)}__${safeSlug(rt.name)}`,
                description: `[MCP:${name}] ${rt.description || rt.name}`,
                parameters: rt.inputSchema || { type: 'object', properties: {} },
              },
            },
            mutating: !readOnly,
            category: 'extension',
            capability: readOnly ? 'mcp:read' : 'mcp:write',
            packId,
            mcpServer: name,
            handler: async (args) => ({ output: await handle.callTool(rt.name, args), mutated: !readOnly }),
          };
        });
        defaultToolRegistry.registerPack({ id: packId, tools });
        nextStatuses.push({ name, transport, connected: true, toolCount: tools.length });
        logInfo('MCP', `Connected "${name}" (${tools.length} tool(s))`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        logWarn('MCP', `Failed connecting "${name}"`, err);
        nextStatuses.push({ name, transport, connected: false, toolCount: 0, error: msg });
      }
    }
    this.statuses = nextStatuses;
    return nextStatuses;
  }

  public listStatus(): McpServerStatus[] {
    return [...this.statuses];
  }

  public dispose(): void {
    for (const [name, client] of this.clients.entries()) {
      defaultToolRegistry.unregisterPack(`mcp:${name}`);
      client.dispose();
    }
    this.clients.clear();
  }
}

export const defaultMcpManager = new McpManager();
