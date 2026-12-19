import * as fs from 'fs';
import * as path from 'path';
import { getMcpConfigPath, getMcpsDirPath } from '../storage/companionPaths';
import { logWarn } from '../../core/logging/logger';
import { McpConfigFile } from './mcpTypes';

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

export function resolveMcpConfigPath(root: string): string {
  const primary = getMcpConfigPath(root);
  if (fs.existsSync(primary)) return primary;
  const legacy = path.join(root, ...LEGACY_MCP_REL);
  return fs.existsSync(legacy) ? legacy : primary;
}

export async function ensureMcpConfigFiles(root: string, starterConfig: McpConfigFile): Promise<string> {
  const dir = getMcpsDirPath(root);
  const full = getMcpConfigPath(root);
  const helloScript = path.join(dir, 'hello-server.mjs');
  await fs.promises.mkdir(dir, { recursive: true });
  if (!fs.existsSync(helloScript)) await fs.promises.writeFile(helloScript, STARTER_HELLO_SERVER, 'utf8');
  if (!fs.existsSync(full)) await fs.promises.writeFile(full, JSON.stringify(starterConfig, null, 2) + '\n', 'utf8');
  return full;
}

export function readMcpConfigFile(root: string): McpConfigFile {
  const full = resolveMcpConfigPath(root);
  try {
    if (!fs.existsSync(full)) return {};
    return JSON.parse(fs.readFileSync(full, 'utf8')) as McpConfigFile;
  } catch (err) {
    logWarn('MCP', 'Invalid mcp.json', err);
    return {};
  }
}
