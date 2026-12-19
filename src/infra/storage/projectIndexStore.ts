import * as fs from 'fs';
import * as path from 'path';
import { getActiveWorkspaceRootPath } from './workspaceRoot';
import { formatProjectIndexMarkdown } from './projectIndexTree';

export interface ProjectIndexEntry {
  relPath: string;
  relDir: string;
  fileName: string;
  lineCount: number;
  size: number;
  mtimeMs: number;
  exports: string[];
  imports: string[];
}

export interface ProjectIndexStats {
  totalFiles: number;
  added: number;
  updated: number;
  removed: number;
  entries: ProjectIndexEntry[];
}

export const INDEX_REL = ['.studio_companion', 'scratch_pad', 'project_index'];

let cachedIndex: { root: string; at: number; entries: ProjectIndexEntry[] } | null = null;

export function getIndexDirPath(): string | null {
  const root = getActiveWorkspaceRootPath();
  return root ? path.join(root, ...INDEX_REL) : null;
}

export function setCachedProjectIndex(root: string, entries: ProjectIndexEntry[]): void {
  cachedIndex = { root, at: Date.now(), entries };
}

export function readProjectIndexEntriesSync(): ProjectIndexEntry[] {
  const root = getActiveWorkspaceRootPath();
  const dir = getIndexDirPath();
  if (!root || !dir) return [];
  const now = Date.now();
  if (cachedIndex && cachedIndex.root === root && now - cachedIndex.at < 2000) return cachedIndex.entries;
  const manifestPath = path.join(dir, 'files.json');
  try {
    if (!fs.existsSync(manifestPath)) return [];
    const parsed = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as Record<string, ProjectIndexEntry>;
    const entries = Object.values(parsed).sort((a, b) => a.relPath.localeCompare(b.relPath));
    cachedIndex = { root, at: now, entries };
    return entries;
  } catch {
    return [];
  }
}

export async function loadExistingIndexMap(manifestPath: string): Promise<Record<string, ProjectIndexEntry>> {
  try {
    if (fs.existsSync(manifestPath)) return JSON.parse(await fs.promises.readFile(manifestPath, 'utf8'));
  } catch {
    return {};
  }
  return {};
}

export async function writeProjectIndexFiles(
  manifestPath: string,
  indexMdPath: string,
  existing: Record<string, ProjectIndexEntry>,
  entries: ProjectIndexEntry[]
): Promise<void> {
  await fs.promises.writeFile(manifestPath, JSON.stringify(existing, null, 2), 'utf8');
  await fs.promises.writeFile(indexMdPath, formatProjectIndexMarkdown(entries), 'utf8');
}
