import * as readline from 'node:readline';

const send = (obj) => process.stdout.write(JSON.stringify(obj) + '\n');
const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });

rl.on('line', (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  let req;
  try { req = JSON.parse(trimmed); } catch { return; }
  const { id, method, params } = req;
  if (id === undefined) return;

  if (method === 'initialize') {
    return send({
      jsonrpc: '2.0', id,
      result: {
        protocolVersion: '2024-11-05',
        capabilities: { tools: {} },
        serverInfo: { name: 'hello-local', version: '1.0.0' },
      },
    });
  }

  if (method === 'tools/list') {
    return send({
      jsonrpc: '2.0', id,
      result: {
        tools: [{
          name: 'ping',
          description: 'Simple example MCP tool that echoes a message with a timestamp.',
          inputSchema: {
            type: 'object',
            properties: { message: { type: 'string', description: 'Optional message to echo' } },
          },
          annotations: { readOnlyHint: true },
        }],
      },
    });
  }

  if (method === 'tools/call') {
    const msg = params?.arguments?.message || 'pong';
    return send({
      jsonrpc: '2.0', id,
      result: { content: [{ type: 'text', text: `[hello-local] ${msg} (${new Date().toISOString()})` }] },
    });
  }

  send({ jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${method}` } });
});
