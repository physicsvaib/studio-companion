import * as fs from 'fs';
import { getRuntimeHost } from '../core/host/runtimeHost';
import { findWorkspaceFiles } from '../infra/storage/workspaceFiles';
import { queryProjectIndex, readProjectIndexEntriesSync } from '../infra/storage/projectIndex';
import { resolveWorkspacePath } from './snapshotDiff';
import { isSensitiveFilePath } from '../core/permissions/secretGuard';
import { runRepoWorkerTask } from '../infra/platform/workerBridge';
import type { ToolExecutionResult } from './tools';

export async function executeReadTool(
  name: string,
  args: Record<string, unknown>
): Promise<ToolExecutionResult | null> {
  switch (name) {
    case 'list_files': {
      const rawGlob = String(args.glob || '**/*').trim();
      const glob = rawGlob.includes(',') && !rawGlob.startsWith('{') ? `{${rawGlob}}` : rawGlob;
      const limit = Math.min(Number(args.limit) || 100, 300);
      if (glob === '**/*' || glob === '*') {
        const indexed = readProjectIndexEntriesSync();
        if (indexed.length > 0) {
          const rows = indexed.slice(0, limit).map((e) => {
            const exp = e.exports.length ? ` [${e.exports.slice(0, 4).join(', ')}]` : '';
            return `${e.relPath} (${e.lineCount}L)${exp}`;
          });
          return { output: rows.join('\n') };
        }
      }
      const paths = await findWorkspaceFiles(glob, limit);
      return { output: paths.length ? paths.join('\n') : 'No matching files found.' };
    }

    case 'read_file': {
      const relPath = String(args.path ?? args.file_path ?? '').trim();
      if (!relPath) return { output: 'Tool error: Missing required "path" argument.' };
      if (isSensitiveFilePath(relPath)) return { output: `Blocked: "${relPath}" is a protected secret/sensitive file.` };
      const fullPath = resolveWorkspacePath(relPath);
      const stat = await fs.promises.stat(fullPath);
      if (stat.size > 1024 * 1024) return { output: `File too large (${Math.round(stat.size / 1024)} KB). Use search_text or smaller target files.` };
      const text = await fs.promises.readFile(fullPath, 'utf8');
      const lines = text.split('\n');
      const start = Math.max(1, Number(args.startLine ?? args.start_line) || 1);
      const end = Math.max(start, Math.min(lines.length, Number(args.endLine ?? args.end_line) || lines.length));
      const slice = lines.slice(start - 1, end).map((l, idx) => `${start + idx}: ${l}`);
      return { output: slice.join('\n').slice(0, 24000) };
    }

    case 'get_symbols': {
      const editor = getRuntimeHost().editor;
      if (!editor?.getSymbols) return { output: 'Symbol provider is unavailable in headless mode.' };
      const lines = await editor.getSymbols(String(args.path));
      return { output: lines.length ? lines.join('\n').slice(0, 12000) : 'No symbols found.' };
    }

    case 'search_text': {
      const query = String(args.query || '');
      if (!query) return { output: 'Query cannot be empty.' };
      const rawGlob = String(args.glob || '**/*').trim();
      const glob = rawGlob.includes(',') && !rawGlob.startsWith('{') ? `{${rawGlob}}` : rawGlob;
      const rootDir = getRuntimeHost().getWorkspaceRoot();
      const isAlternation = query.includes('|');
      let queryRe: RegExp | null = null;
      if (isAlternation) { try { queryRe = new RegExp(query, 'i'); } catch { queryRe = null; } }
      const indexedHits = glob === '**/*' ? queryProjectIndex(query, 35).filter((h) => h.score > 0).map((h) => h.entry.relPath) : [];
      const simpleExt = glob === '**/*' ? undefined : glob.match(/^\*\*\/\*(\.[a-zA-Z0-9]+)$/)?.[1];
      if (indexedHits.length === 0 && !queryRe && rootDir && (glob === '**/*' || simpleExt)) {
        const workerHits = await runRepoWorkerTask<string[]>('searchText', { rootDir, query, extFilter: simpleExt });
        if (workerHits) return { output: workerHits.length ? workerHits.join('\n') : 'No matches found.' };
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
        } catch { /* ignore unreadable */ }
      }
      if (hits.length === 0 && indexedHits.length > 0 && rootDir && !queryRe) {
        const workerHits = await runRepoWorkerTask<string[]>('searchText', { rootDir, query, extFilter: simpleExt });
        if (workerHits) return { output: workerHits.length ? workerHits.join('\n') : 'No matches found.' };
      }
      return { output: hits.length ? hits.join('\n') : 'No matches found.' };
    }

    case 'get_diagnostics': {
      const editor = getRuntimeHost().editor;
      if (!editor?.getDiagnostics) return { output: 'Diagnostics unavailable in headless mode.' };
      const filterPath = args.path ? String(args.path) : undefined;
      const out = editor.getDiagnostics(filterPath);
      return { output: out.length ? out.slice(0, 80).join('\n') : 'No diagnostics found.' };
    }

    default:
      return null;
  }
}
