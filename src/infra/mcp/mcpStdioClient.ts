import { ChildProcessWithoutNullStreams, spawn } from 'child_process';
import { McpClientHandle, McpPromptInfo, McpRemoteTool, McpResourceInfo, McpServerConfig } from './mcpTypes';

interface JsonRpcResponse { id?: number; result?: unknown; error?: { code?: number; message?: string }; }

function formatMcpCallResult(res: unknown): string {
  const obj = (res || {}) as { content?: Array<{ type?: string; text?: string }>; isError?: boolean };
  const parts = Array.isArray(obj.content)
    ? obj.content.map((c) => (typeof c?.text === 'string' ? c.text : JSON.stringify(c))).filter(Boolean)
    : [];
  const text = parts.join('\n') || JSON.stringify(res ?? {});
  return obj.isError ? `Tool error: ${text}` : text;
}

function formatMcpPromptResult(res: unknown): string {
  const obj = (res || {}) as { messages?: Array<{ role?: string; content?: { text?: string } | Array<{ text?: string }> }> };
  if (!Array.isArray(obj.messages)) return JSON.stringify(res ?? {});
  return obj.messages.map((m) => {
    const c = Array.isArray(m.content) ? m.content.map((p) => p.text || '').join('\n') : (m.content?.text || '');
    return `[${m.role || 'user'}] ${c}`;
  }).join('\n\n');
}

function formatMcpResourceResult(res: unknown): string {
  const obj = (res || {}) as { contents?: Array<{ uri?: string; text?: string; blob?: string }> };
  if (!Array.isArray(obj.contents)) return JSON.stringify(res ?? {});
  return obj.contents.map((c) => c.text ?? (c.blob ? `[binary ${c.blob.length} bytes]` : '')).filter(Boolean).join('\n');
}

export async function connectStdioMcp(cfg: McpServerConfig, cwd?: string): Promise<McpClientHandle> {
  if (!cfg.command) throw new Error('MCP stdio server missing command.');
  const needsWinShell = process.platform === 'win32'
    && !/[\\/]/.test(cfg.command)
    && !/\.(exe|cmd|bat|com)$/i.test(cfg.command);
  const proc: ChildProcessWithoutNullStreams = spawn(cfg.command, cfg.args ?? [], {
    cwd, env: { ...process.env, ...(cfg.env ?? {}) }, stdio: ['pipe', 'pipe', 'pipe'], shell: needsWinShell, windowsHide: true,
  });
  let nextId = 1;
  let buffer = '';
  const pending = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void; timer: ReturnType<typeof setTimeout> }>();
  const rejectAll = (reason: string) => {
    for (const [id, p] of pending.entries()) { clearTimeout(p.timer); p.reject(new Error(reason)); pending.delete(id); }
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
            const p = pending.get(msg.id)!; pending.delete(msg.id); clearTimeout(p.timer);
            if (msg.error) p.reject(new Error(msg.error.message || 'MCP error')); else p.resolve(msg.result);
          }
        } catch { /* ignore non-JSON stdout */ }
      }
      nl = buffer.indexOf('\n');
    }
  });
  proc.on('error', (err) => rejectAll(`MCP process error: ${err.message}`));
  proc.on('close', (code) => rejectAll(`MCP process exited (${code ?? 'null'})`));

  const request = (method: string, params?: Record<string, unknown>, timeoutMs = 20000): Promise<unknown> =>
    new Promise((resolve, reject) => {
      const id = nextId++;
      const timer = setTimeout(() => { pending.delete(id); reject(new Error(`MCP request "${method}" timed out`)); }, timeoutMs);
      pending.set(id, { resolve, reject, timer });
      proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params: params ?? {} }) + '\n');
    });

  await request('initialize', { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'studio-companion', version: '0.13.8' } }, 15000);
  proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');

  return {
    async listTools(): Promise<McpRemoteTool[]> {
      const res = (await request('tools/list')) as { tools?: McpRemoteTool[] };
      return Array.isArray(res?.tools) ? res.tools : [];
    },
    async callTool(name: string, args: Record<string, unknown>): Promise<string> {
      return formatMcpCallResult(await request('tools/call', { name, arguments: args }, 45000));
    },
    async listPrompts(): Promise<McpPromptInfo[]> {
      try { const r = (await request('prompts/list', {}, 6000)) as { prompts?: McpPromptInfo[] }; return Array.isArray(r?.prompts) ? r.prompts : []; } catch { return []; }
    },
    async getPrompt(name: string, args?: Record<string, string>): Promise<string> {
      return formatMcpPromptResult(await request('prompts/get', { name, arguments: args ?? {} }, 15000));
    },
    async listResources(): Promise<McpResourceInfo[]> {
      try { const r = (await request('resources/list', {}, 6000)) as { resources?: McpResourceInfo[] }; return Array.isArray(r?.resources) ? r.resources : []; } catch { return []; }
    },
    async readResource(uri: string): Promise<string> {
      return formatMcpResourceResult(await request('resources/read', { uri }, 15000));
    },
    dispose(): void { rejectAll('MCP client disposed'); try { proc.kill(); } catch { /* ignore */ } },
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
  await rpc('initialize', { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'studio-companion', version: '0.13.8' } });
  return {
    async listTools(): Promise<McpRemoteTool[]> { const r = (await rpc('tools/list')) as { tools?: McpRemoteTool[] }; return Array.isArray(r?.tools) ? r.tools : []; },
    async callTool(name: string, args: Record<string, unknown>): Promise<string> { return formatMcpCallResult(await rpc('tools/call', { name, arguments: args })); },
    async listPrompts(): Promise<McpPromptInfo[]> { try { const r = (await rpc('prompts/list')) as { prompts?: McpPromptInfo[] }; return Array.isArray(r?.prompts) ? r.prompts : []; } catch { return []; } },
    async getPrompt(name: string, args?: Record<string, string>): Promise<string> { return formatMcpPromptResult(await rpc('prompts/get', { name, arguments: args ?? {} })); },
    async listResources(): Promise<McpResourceInfo[]> { try { const r = (await rpc('resources/list')) as { resources?: McpResourceInfo[] }; return Array.isArray(r?.resources) ? r.resources : []; } catch { return []; } },
    async readResource(uri: string): Promise<string> { return formatMcpResourceResult(await rpc('resources/read', { uri })); },
    dispose(): void {},
  };
}
