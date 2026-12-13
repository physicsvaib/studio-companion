import * as vscode from 'vscode';
import { resolveWorkspaceUri } from './snapshotDiff';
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
      const uris = await vscode.workspace.findFiles(
        glob,
        '**/{node_modules,.git,dist,__pycache__,.venv}/**',
        limit
      );
      const paths = uris.map((u) => vscode.workspace.asRelativePath(u, false)).sort();
      return { output: paths.length ? paths.join('\n') : 'No matching files found.' };
    }

    case 'read_file': {
      const relPath = String(args.path ?? args.file_path ?? '').trim();
      if (!relPath) return { output: 'Tool error: Missing required "path" argument.' };
      if (isSensitiveFilePath(relPath)) return { output: `Blocked: "${relPath}" is a protected secret/sensitive file.` };
      const uri = resolveWorkspaceUri(relPath);
      const stat = await vscode.workspace.fs.stat(uri);
      if (stat.size > 1024 * 1024) return { output: `File too large (${Math.round(stat.size / 1024)} KB). Use search_text or smaller target files.` };
      const bytes = await vscode.workspace.fs.readFile(uri);
      const lines = Buffer.from(bytes).toString('utf8').split('\n');
      const start = Math.max(1, Number(args.startLine ?? args.start_line) || 1);
      const end = Math.max(start, Math.min(lines.length, Number(args.endLine ?? args.end_line) || lines.length));
      const slice = lines.slice(start - 1, end).map((l, idx) => `${start + idx}: ${l}`);
      return { output: slice.join('\n').slice(0, 24000) };
    }

    case 'get_symbols': {
      const uri = resolveWorkspaceUri(String(args.path));
      const symbols = await vscode.commands.executeCommand<vscode.DocumentSymbol[]>(
        'vscode.executeDocumentSymbolProvider',
        uri
      );
      if (!symbols || symbols.length === 0) return { output: 'No symbols found.' };
      const lines: string[] = [];
      const walk = (items: vscode.DocumentSymbol[], depth = 0) => {
        for (const s of items) {
          const indent = '  '.repeat(depth);
          const kind = vscode.SymbolKind[s.kind];
          lines.push(`${indent}${kind} ${s.name} (L${s.range.start.line + 1}-${s.range.end.line + 1})`);
          if (s.children.length) walk(s.children, depth + 1);
        }
      };
      walk(symbols);
      return { output: lines.join('\n').slice(0, 12000) };
    }

    case 'search_text': {
      const query = String(args.query || '');
      if (!query) return { output: 'Query cannot be empty.' };
      const rawGlob = String(args.glob || '**/*').trim();
      const glob = rawGlob.includes(',') && !rawGlob.startsWith('{') ? `{${rawGlob}}` : rawGlob;
      const rootDir = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
      const isAlternation = query.includes('|');
      let queryRe: RegExp | null = null;
      if (isAlternation) { try { queryRe = new RegExp(query, 'i'); } catch { queryRe = null; } }
      const simpleExt = glob === '**/*' ? undefined : glob.match(/^\*\*\/\*(\.[a-zA-Z0-9]+)$/)?.[1];
      if (!queryRe && rootDir && (glob === '**/*' || simpleExt)) {
        const workerHits = await runRepoWorkerTask<string[]>('searchText', { rootDir, query, extFilter: simpleExt });
        if (workerHits) return { output: workerHits.length ? workerHits.join('\n') : 'No matches found.' };
      }
      const uris = await vscode.workspace.findFiles(
        glob,
        '**/{node_modules,.git,dist,__pycache__,.venv}/**',
        200
      );
      const hits: string[] = [];
      for (const uri of uris) {
        if (hits.length >= 50) break;
        if (isSensitiveFilePath(vscode.workspace.asRelativePath(uri, false))) continue;
        const stat = await vscode.workspace.fs.stat(uri);
        if (stat.size > 512 * 1024) continue;
        const bytes = await vscode.workspace.fs.readFile(uri);
        const text = Buffer.from(bytes).toString('utf8');
        const matched = queryRe ? queryRe.test(text) : text.includes(query);
        if (!matched) continue;
        const rel = vscode.workspace.asRelativePath(uri, false);
        const lines = text.split('\n');
        lines.forEach((line, i) => {
          if (hits.length < 50 && (queryRe ? queryRe.test(line) : line.includes(query))) {
            hits.push(`${rel}:${i + 1}: ${line.trim()}`);
          }
        });
      }
      return { output: hits.length ? hits.join('\n') : 'No matches found.' };
    }

    case 'get_diagnostics': {
      const filterPath = args.path ? String(args.path) : undefined;
      const all = vscode.languages.getDiagnostics();
      const out: string[] = [];
      for (const [uri, diags] of all) {
        const rel = vscode.workspace.asRelativePath(uri, false);
        if (filterPath && rel !== filterPath) continue;
        for (const d of diags) {
          const sev = vscode.DiagnosticSeverity[d.severity];
          out.push(`${rel}:${d.range.start.line + 1}: [${sev}] ${d.message}`);
        }
      }
      return { output: out.length ? out.slice(0, 80).join('\n') : 'No diagnostics found.' };
    }

    default:
      return null;
  }
}
