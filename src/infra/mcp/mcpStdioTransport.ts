import { ChildProcessWithoutNullStreams, spawn } from 'child_process';
import { McpServerConfig } from './mcpTypes';
import { JsonRpcResponse, RpcRequestFn } from './mcpClientHandle';
import { logWarn } from '../../core/logging/logger';

export async function createStdioRpcTransport(
  cfg: McpServerConfig,
  cwd?: string,
): Promise<{ request: RpcRequestFn; dispose: () => void }> {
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
            const p = pending.get(msg.id)!;
            pending.delete(msg.id);
            clearTimeout(p.timer);
            if (msg.error) p.reject(new Error(msg.error.message || 'MCP error'));
            else p.resolve(msg.result);
          }
        } catch (err) {
          logWarn('MCP', 'Ignoring non-JSON stdio line', err);
        }
      }
      nl = buffer.indexOf('\n');
    }
  });
  proc.on('error', (err) => rejectAll(`MCP process error: ${err.message}`));
  proc.on('close', (code) => rejectAll(`MCP process exited (${code ?? 'null'})`));

  const request: RpcRequestFn = (method, params, timeoutMs = 20000) =>
    new Promise((resolve, reject) => {
      const id = nextId++;
      const timer = setTimeout(() => { pending.delete(id); reject(new Error(`MCP request "${method}" timed out`)); }, timeoutMs);
      pending.set(id, { resolve, reject, timer });
      proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params: params ?? {} }) + '\n');
    });

  await request('initialize', { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'studio-companion', version: '0.13.8' } }, 15000);
  proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');

  return {
    request,
    dispose: () => {
      rejectAll('MCP client disposed');
      try { proc.kill(); } catch (err) { logWarn('MCP', 'Process kill skipped', err); }
    },
  };
}
