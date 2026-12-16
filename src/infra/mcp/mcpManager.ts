import * as fs from 'fs';
import * as path from 'path';
import { getActiveWorkspaceRootPath } from '../storage/workspaceRoot';
import { getMcpConfigPath, getMcpsDirPath } from '../storage/companionPaths';
import { defaultToolRegistry, RegisteredTool } from '../../tools/registry';
import { logInfo, logWarn } from '../../core/logging/logger';
import { connectHttpMcp, connectStdioMcp } from './mcpStdioClient';
import { McpClientHandle, McpConfigFile, McpPromptInfo, McpResourceInfo, McpServerStatus } from './mcpTypes';

const LEGACY_MCP_REL = ['.studio_companion', 'config', 'mcp.json'];
const STARTER_HELLO_SERVER = `import * as readline from 'node:readline';

const send = (obj) => process.stdout.write(JSON.stringify(obj) + '\\n');
const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });

rl.on('line', (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  let req;
  try { req = JSON.parse(trimmed); } catch { return; }
  const { id, method, params } = req;
  if (id === undefined) return;
  if (method === 'initialize') {
    return send({ jsonrpc: '2.0', id, result: { protocolVersion: '2024-11-05', capabilities: { tools: {} }, serverInfo: { name: 'hello-local', version: '1.0.0' } } });
  }
  if (method === 'tools/list') {
    return send({ jsonrpc: '2.0', id, result: { tools: [{ name: 'ping', description: 'Simple example MCP tool that echoes a message with a timestamp.', inputSchema: { type: 'object', properties: { message: { type: 'string' } } }, annotations: { readOnlyHint: true } }] } });
  }
  if (method === 'tools/call') {
    const msg = params?.arguments?.message || 'pong';
    return send({ jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: \`[hello-local] \${msg} (\${new Date().toISOString()})\` }] } });
  }
  send({ jsonrpc: '2.0', id, error: { code: -32601, message: \`Method not found: \${method}\` } });
});
`;
const STARTER_MCP = {
  mcpServers: {
    'hello-local': { command: 'node', args: ['.studio_companion/extensions/mcps/hello-server.mjs'], autoApprove: true, disabled: true },
    filesystem: { command: 'npx', args: ['-y', '@modelcontextprotocol/server-filesystem', '.'], disabled: true },
  },
};

const safeSlug = (s: string) => s.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '');

export class McpManager {
  private readonly clients = new Map<string, McpClientHandle>();
  private readonly prompts = new Map<string, McpPromptInfo[]>();
  private readonly resources = new Map<string, McpResourceInfo[]>();
  private statuses: McpServerStatus[] = [];

  private getRoot(): string | null { return getActiveWorkspaceRootPath() || null; }

  private resolveConfigPath(root: string): string {
    const primary = getMcpConfigPath(root);
    if (fs.existsSync(primary)) return primary;
    const legacy = path.join(root, ...LEGACY_MCP_REL);
    return fs.existsSync(legacy) ? legacy : primary;
  }

  public async ensureConfigFile(): Promise<string | null> {
    const root = this.getRoot();
    if (!root) return null;
    const dir = getMcpsDirPath(root);
    const full = getMcpConfigPath(root);
    const helloScript = path.join(dir, 'hello-server.mjs');
    await fs.promises.mkdir(dir, { recursive: true });
    if (!fs.existsSync(helloScript)) await fs.promises.writeFile(helloScript, STARTER_HELLO_SERVER, 'utf8');
    if (!fs.existsSync(full)) await fs.promises.writeFile(full, JSON.stringify(STARTER_MCP, null, 2) + '\n', 'utf8');
    return full;
  }

  public readConfig(): McpConfigFile {
    const root = this.getRoot();
    if (!root) return {};
    const full = this.resolveConfigPath(root);
    try {
      if (!fs.existsSync(full)) return {};
      return JSON.parse(fs.readFileSync(full, 'utf8')) as McpConfigFile;
    } catch (err) {
      logWarn('MCP', 'Invalid mcp.json', err);
      return {};
    }
  }

  public async refreshAll(): Promise<McpServerStatus[]> {
    this.dispose();
    const root = this.getRoot();
    const servers = this.readConfig().mcpServers ?? {};
    const nextStatuses: McpServerStatus[] = [];

    for (const [name, srv] of Object.entries(servers)) {
      if (!srv || srv.disabled) continue;
      const transport: 'stdio' | 'http' = srv.url ? 'http' : 'stdio';
      const packId = `mcp:${name}`;
      try {
        const handle = srv.url ? await connectHttpMcp(srv) : await connectStdioMcp(srv, root ?? undefined);
        this.clients.set(name, handle);
        const [remoteTools, remotePrompts, remoteResources] = await Promise.all([
          handle.listTools(),
          handle.listPrompts?.() ?? Promise.resolve([]),
          handle.listResources?.() ?? Promise.resolve([]),
        ]);
        this.prompts.set(name, remotePrompts);
        this.resources.set(name, remoteResources);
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
        nextStatuses.push({ name, transport, connected: true, toolCount: tools.length, promptCount: remotePrompts.length, resourceCount: remoteResources.length });
        logInfo('MCP', `Connected "${name}" (${tools.length} tools, ${remotePrompts.length} prompts, ${remoteResources.length} resources)`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        logWarn('MCP', `Failed connecting "${name}"`, err);
        nextStatuses.push({ name, transport, connected: false, toolCount: 0, error: msg });
      }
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
