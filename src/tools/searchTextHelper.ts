import * as fs from 'fs';
import { getRuntimeHost } from '../core/host/runtimeHost';
import { isSensitiveFilePath } from '../core/permissions/secretGuard';
import { runRepoWorkerTask } from '../infra/platform/workerBridge';
import { findWorkspaceFiles } from '../infra/storage/workspaceFiles';
import { resolveWorkspacePath } from './snapshotDiff';

export async function searchWorkspaceText(
  query: string,
  glob: string,
  queryRe: RegExp | null,
  indexedHits: string[],
): Promise<string> {
  const rootDir = getRuntimeHost().getWorkspaceRoot();
  const simpleExt = glob === '**/*' ? undefined : glob.match(/^\*\*\/\*(\.[a-zA-Z0-9]+)$/)?.[1];
  if (indexedHits.length === 0 && !queryRe && rootDir && (glob === '**/*' || simpleExt)) {
    const workerHits = await runRepoWorkerTask<string[]>('searchText', { rootDir, query, extFilter: simpleExt });
    if (workerHits) return workerHits.length ? workerHits.join('\n') : 'No matches found.';
  }
  const relPaths = indexedHits.length > 0 ? indexedHits : await findWorkspaceFiles(glob, 200);
  const hits: string[] = [];
  for (const rel of relPaths) {
    if (hits.length >= 50) break;
    if (isSensitiveFilePath(rel)) continue;
    try {
      const fullPath = resolveWorkspacePath(rel);
      const stat = await fs.promises.stat(fullPath);
      if (stat.size > 512 * 1024) continue;
      const text = await fs.promises.readFile(fullPath, 'utf8');
      const matched = queryRe ? queryRe.test(text) : text.includes(query);
      if (!matched) continue;
      text.split('\n').forEach((line, i) => {
        if (hits.length < 50 && (queryRe ? queryRe.test(line) : line.includes(query))) {
          hits.push(`${rel}:${i + 1}: ${line.trim()}`);
        }
      });
    } catch (err) {
      void err;
    }
  }
  if (hits.length === 0 && indexedHits.length > 0 && rootDir && !queryRe) {
    const workerHits = await runRepoWorkerTask<string[]>('searchText', { rootDir, query, extFilter: simpleExt });
    if (workerHits) return workerHits.length ? workerHits.join('\n') : 'No matches found.';
  }
  return hits.length ? hits.join('\n') : 'No matches found.';
}
