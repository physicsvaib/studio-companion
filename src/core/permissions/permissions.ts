import { getRuntimeHost } from '../host/runtimeHost';
import { getActiveWorkspaceRootPath } from '../../infra/storage/workspaceRoot';
import * as fs from 'fs';
import * as path from 'path';

interface PermissionsFile {
  allowedCommands: string[];
}

let cachedPrefixes: string[] | null = null;
let cachedAt = 0;

function getPermissionsPath(): string | null {
  const root = getActiveWorkspaceRootPath();
  return root ? path.join(root, '.studio_companion', 'config', 'permissions.json') : null;
}

export function extractCommandPrefix(command: string): string {
  const cleaned = String(command || '').trim().replace(/\s+/g, ' ');
  const parts = cleaned.split(' ').filter(Boolean);
  if (parts.length === 0) return '';
  if (parts.length >= 2 && /^(cargo|npm|pnpm|yarn|npx|git|python|python3|pip|go|docker|make|pytest)$/i.test(parts[0])) {
    return `${parts[0]} ${parts[1]}`;
  }
  return parts[0];
}

function readAllowedSync(): string[] {
  const now = Date.now();
  if (cachedPrefixes && now - cachedAt < 4000) return cachedPrefixes;
  const fromSettings = (getRuntimeHost().getSetting<string[]>('allowedTerminalCommands') || [])
    .map((s) => String(s).trim())
    .filter(Boolean);
  const p = getPermissionsPath();
  let fromFile: string[] = [];
  if (p && fs.existsSync(p)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(p, 'utf8')) as Partial<PermissionsFile>;
      if (Array.isArray(parsed.allowedCommands)) {
        fromFile = parsed.allowedCommands.map((s) => String(s).trim()).filter(Boolean);
      }
    } catch { /* ignore */ }
  }
  cachedPrefixes = Array.from(new Set([...fromSettings, ...fromFile]));
  cachedAt = now;
  return cachedPrefixes;
}

export function isCommandAlwaysAllowed(command: string): boolean {
  const trimmed = String(command || '').trim();
  if (!trimmed) return false;
  const list = readAllowedSync();
  return list.some((prefix) => trimmed === prefix || trimmed.startsWith(`${prefix} `));
}

export async function allowCommandPrefix(command: string): Promise<string> {
  const prefix = extractCommandPrefix(command);
  const p = getPermissionsPath();
  if (!prefix || !p) return prefix;

  const current = new Set(readAllowedSync());
  current.add(prefix);
  const next = Array.from(current);
  cachedPrefixes = next;
  cachedAt = Date.now();

  try {
    fs.mkdirSync(path.dirname(p), { recursive: true });
    await fs.promises.writeFile(p, JSON.stringify({ allowedCommands: next }, null, 2) + '\n', 'utf8');
  } catch (err) {
    console.warn('[permissions] write failed:', err);
  }
  return prefix;
}
