import { Worker } from 'worker_threads';
import * as fs from 'fs';
import * as path from 'path';

let nextReqId = 1;

function resolveWorkerPath(): string | null {
  const candidates = [
    path.join(__dirname, 'repoWorker.js'),
    path.join(__dirname, '..', 'dist', 'repoWorker.js'),
  ];
  return candidates.find((p) => fs.existsSync(p)) || null;
}

export async function runRepoWorkerTask<T>(
  type: 'scanProject' | 'searchText',
  payload: Record<string, unknown>,
  timeoutMs = 20000
): Promise<T | null> {
  const workerPath = resolveWorkerPath();
  if (!workerPath) return null;

  return new Promise<T | null>((resolve) => {
    let settled = false;
    const worker = new Worker(workerPath);
    const id = nextReqId++;

    const finish = (val: T | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      void worker.terminate();
      resolve(val);
    };

    const timer = setTimeout(() => finish(null), timeoutMs);

    worker.on('message', (msg: { id: number; ok: boolean; result?: T }) => {
      if (msg.id !== id) return;
      finish(msg.ok ? (msg.result ?? null) : null);
    });
    worker.on('error', () => finish(null));
    worker.on('exit', () => finish(null));

    worker.postMessage({ id, type, payload });
  });
}
