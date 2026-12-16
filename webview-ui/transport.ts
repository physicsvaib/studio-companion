import type { VsCodeApi } from './types';

export interface ClientTransport {
  postMessage(msg: unknown): void;
  onMessage(handler: (msg: unknown) => void): () => void;
}

export function createVsCodeTransport(vscode: VsCodeApi): ClientTransport {
  return {
    postMessage: (msg) => vscode.postMessage(msg),
    onMessage: (handler) => {
      const listener = (event: MessageEvent) => handler(event.data);
      window.addEventListener('message', listener);
      return () => window.removeEventListener('message', listener);
    },
  };
}

export function createWebSocketTransport(wsUrl: string): ClientTransport {
  let ws: WebSocket | null = null;
  const queue: string[] = [];
  const listeners = new Set<(msg: unknown) => void>();

  const connect = () => {
    ws = new WebSocket(wsUrl);
    ws.onopen = () => { while (queue.length > 0) ws?.send(queue.shift()!); };
    ws.onmessage = (ev) => {
      try { const data = JSON.parse(String(ev.data)); listeners.forEach((fn) => fn(data)); }
      catch { /* ignore malformed frame */ }
    };
    ws.onclose = () => { setTimeout(connect, 1500); };
  };
  connect();

  return {
    postMessage: (msg) => {
      const payload = JSON.stringify(msg);
      if (ws && ws.readyState === WebSocket.OPEN) ws.send(payload);
      else queue.push(payload);
    },
    onMessage: (handler) => {
      listeners.add(handler);
      return () => { listeners.delete(handler); };
    },
  };
}

export function resolveClientTransport(): { api: VsCodeApi; transport: ClientTransport } {
  const acquire = (globalThis as { acquireVsCodeApi?: () => VsCodeApi }).acquireVsCodeApi;
  if (typeof acquire === 'function') {
    const api = acquire();
    return { api, transport: createVsCodeTransport(api) };
  }
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  const transport = createWebSocketTransport(`${proto}//${location.host}/ws`);
  const api: VsCodeApi = { postMessage: (msg) => transport.postMessage(msg) };
  return { api, transport };
}
