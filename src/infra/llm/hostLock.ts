import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

const LOCK_DIR = path.join(os.tmpdir(), 'studio-companion-locks');
const POLL_MS = 150;
const HEARTBEAT_MS = 15000;
const STALE_MS = 45000;

interface LockPayload {
  pid: number;
  ts: number;
}

export function isLocalEndpoint(baseUrl: string): boolean {
  try {
    const host = new URL(baseUrl).hostname.toLowerCase();
    return host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '[::1]' || host === '0.0.0.0' || host.endsWith('.local');
  } catch (err) {
    void err;
    return false;
  }
}

export function getHostLockPath(baseUrl: string): string {
  let key = baseUrl.trim().toLowerCase();
  try {
    const u = new URL(baseUrl);
    key = `${u.protocol}//${u.hostname.toLowerCase()}:${u.port || (u.protocol === 'https:' ? '443' : '80')}`;
  } catch (err) {
    void err;
  }
  const hash = crypto.createHash('sha256').update(key).digest('hex').slice(0, 16);
  return path.join(LOCK_DIR, `${hash}.lock`);
}

function isPidAlive(pid: number): boolean {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    return code === 'EPERM';
  }
}

async function readLock(lockPath: string): Promise<LockPayload | null> {
  try {
    const parsed = JSON.parse(await fs.promises.readFile(lockPath, 'utf8')) as Partial<LockPayload>;
    if (typeof parsed.pid === 'number' && typeof parsed.ts === 'number') return { pid: parsed.pid, ts: parsed.ts };
    return null;
  } catch (err) {
    void err;
    return null;
  }
}

function waitAbortable(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) { const e = new Error('Aborted'); e.name = 'AbortError'; reject(e); return; }
    const timer = setTimeout(() => { signal?.removeEventListener('abort', onAbort); resolve(); }, ms);
    const onAbort = () => { clearTimeout(timer); const e = new Error('Aborted'); e.name = 'AbortError'; reject(e); };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

async function tryAcquire(lockPath: string): Promise<boolean> {
  await fs.promises.mkdir(LOCK_DIR, { recursive: true });
  try {
    const handle = await fs.promises.open(lockPath, 'wx');
    try { await handle.writeFile(JSON.stringify({ pid: process.pid, ts: Date.now() }), 'utf8'); } finally { await handle.close(); }
    return true;
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'EEXIST') throw err;
    const holder = await readLock(lockPath);
    if (!holder || !isPidAlive(holder.pid) || Date.now() - holder.ts > STALE_MS) {
      await fs.promises.unlink(lockPath).catch(() => undefined);
    }
    return false;
  }
}

export async function withHostLock<T>(baseUrl: string, signal: AbortSignal | undefined, fn: () => Promise<T>): Promise<T> {
  if (!isLocalEndpoint(baseUrl)) return fn();
  const lockPath = getHostLockPath(baseUrl);
  while (!(await tryAcquire(lockPath))) await waitAbortable(POLL_MS, signal);
  const timer = setInterval(() => {
    void fs.promises.writeFile(lockPath, JSON.stringify({ pid: process.pid, ts: Date.now() }), 'utf8').catch(() => undefined);
  }, HEARTBEAT_MS);
  timer.unref?.();
  try {
    return await fn();
  } finally {
    clearInterval(timer);
    const holder = await readLock(lockPath);
    if (!holder || holder.pid === process.pid) await fs.promises.unlink(lockPath).catch(() => undefined);
  }
}
