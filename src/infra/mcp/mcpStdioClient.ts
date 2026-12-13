import { ChildProcessWithoutNullStreams, spawn } from 'child_process';
import { McpClientHandle, McpRemoteTool, McpServerConfig } from './mcpTypes';

interface JsonRpcResponse {
  id?: number;
  result?: unknown;
  error?: { code?: number; message?: string };
}

function formatMcpCallResult(res: unknown): string {
  const obj = (res || {}) as { content?: Array<{ type?: string; text?: string }>; isError?: boolean };
  const parts = Array.isArray(obj.content)
    ? obj.content.map((c) => (typeof c?.text === 'string' ? c.text : JSON.stringify(c))).filter(Boolean)
    : [];
  const text = parts.join('\n') || JSON.stringify(res ?? {});
  return obj.isError ? `Tool error: ${text}` : text;
}

export async function connectStdioMcp(cfg: McpServerConfig, cwd?: string): Promise<McpClientHandle> {
  if (!cfg.command) throw new Error('MCP stdio server missing command.');
  const proc: ChildProcessWithoutNullStreams = spawn(cfg.command, cfg.args ?? [], {
    cwd,
    env: { ...process.env, ...(cfg.env ?? {}) },
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  let nextId = 1;
  let buffer = '';
  const pending = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void; timer: ReturnType<typeof setTimeout> }>();

  const rejectAll = (reason: string) => {
    for (const [id, p] of pending.entries()) {
      clearTimeout(p.timer);
      p.reject(new Error(reason));
      pending.delete(id);
    }
  };

  proc.stdout.on('data', (chunk: Buffer) => {
    buffer += chunk.toString('utf8');
    let nl = buffer.indexOf('\n');
    while (nl !== -1) {
      const line = buffer.slice(0, nl).trim();
      buffer = buffer.slice(nl + 1);
      if (line) {
        try {
          const msg = JSON.parse(line) as JsonRpcResponse;
          if (typeof msg.id === 'number' && pending.has(msg.id)) {
            const p = pending.get(msg.id)!;
            pending.delete(msg.id);
            clearTimeout(p.timer);
            if (msg.error) p.reject(new Error(msg.error.message || 'MCP error'));
            else p.resolve(msg.result);
          }
        } catch { /* ignore non-JSON stdout noise */ }
      }
      nl = buffer.indexOf('\n');
    }
  });
  proc.on('error', (err) => rejectAll(`MCP process error: ${err.message}`));
  proc.on('close', (code) => rejectAll(`MCP process exited (${code ?? 'null'})`));

  const request = (method: string, params?: Record<string, unknown>, timeoutMs = 20000): Promise<unknown> =>
    new Promise((resolve, reject) => {
      const id = nextId++;
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error(`MCP request "${method}" timed out`));
      }, timeoutMs);
      pending.set(id, { resolve, reject, timer });
      proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params: params ?? {} }) + '\n');
    });

  await request('initialize', {
    protocolVersion: '2024-11-05',
    capabilities: {},
    clientInfo: { name: 'studio-companion', version: '0.12.9' },
  }, 15000);
  proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');

  return {
    async listTools(): Promise<McpRemoteTool[]> {
      const res = (await request('tools/list')) as { tools?: McpRemoteTool[] };
      return Array.isArray(res?.tools) ? res.tools : [];
    },
    async callTool(name: string, args: Record<string, unknown>): Promise<string> {
      const res = await request('tools/call', { name, arguments: args }, 45000);
      return formatMcpCallResult(res);
    },
    dispose(): void {
      rejectAll('MCP client disposed');
      try { proc.kill(); } catch { /* ignore */ }
    },
  };
}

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
  await rpc('initialize', { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'studio-companion', version: '0.12.9' } });
  return {
    async listTools(): Promise<McpRemoteTool[]> {
      const res = (await rpc('tools/list')) as { tools?: McpRemoteTool[] };
      return Array.isArray(res?.tools) ? res.tools : [];
    },
    async callTool(name: string, args: Record<string, unknown>): Promise<string> {
      return formatMcpCallResult(await rpc('tools/call', { name, arguments: args }));
    },
    dispose(): void {},
  };
}
