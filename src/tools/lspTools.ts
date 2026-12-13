import * as vscode from 'vscode';
import * as path from 'path';
import { isSensitiveFilePath } from '../core/permissions/secretGuard';

function resolveWorkspaceFileUri(relPath: string): vscode.Uri | null {
  const root = vscode.workspace.workspaceFolders?.[0]?.uri;
  if (!root || !relPath) return null;
  const resolved = path.resolve(root.fsPath, relPath);
  if (resolved !== root.fsPath && !resolved.startsWith(root.fsPath + path.sep)) return null;
  return vscode.Uri.file(resolved);
}

function findSymbolPosition(doc: vscode.TextDocument, lineNum: number, symbol?: string): vscode.Position {
  const zeroLine = Math.max(0, Math.min(doc.lineCount - 1, Math.floor(lineNum) - 1));
  const lineText = doc.lineAt(zeroLine).text;
  const col = symbol ? Math.max(0, lineText.indexOf(symbol)) : Math.max(0, lineText.search(/\S/));
  return new vscode.Position(zeroLine, col);
}

export async function runLspTool(
  name: 'read_range' | 'find_references' | 'get_definition',
  args: Record<string, unknown>
): Promise<string> {
  const relPath = String(args.path || '').trim();
  if (isSensitiveFilePath(relPath)) return `Blocked: "${relPath}" is a protected secret/sensitive file.`;
  const uri = resolveWorkspaceFileUri(relPath);
  if (!uri) return `Tool error: Invalid workspace path "${relPath}".`;

  const doc = await vscode.workspace.openTextDocument(uri);
  if (name === 'read_range') {
    const start = Math.max(1, Math.floor(Number(args.startLine || 1)));
    const end = Math.min(doc.lineCount, Math.max(start, Math.floor(Number(args.endLine || start + 80))));
    const cappedEnd = Math.min(end, start + 199);
    const out: string[] = [];
    for (let i = start; i <= cappedEnd; i++) {
      out.push(`${i}: ${doc.lineAt(i - 1).text}`);
    }
    return `File: ${relPath} (lines ${start}-${cappedEnd} of ${doc.lineCount})\n${out.join('\n')}`;
  }

  const line = Number(args.line || 1);
  const symbol = typeof args.symbol === 'string' ? args.symbol.trim() : undefined;
  const pos = findSymbolPosition(doc, line, symbol);

  if (name === 'find_references') {
    const locs = (await vscode.commands.executeCommand<vscode.Location[]>('vscode.executeReferenceProvider', uri, pos)) || [];
    if (locs.length === 0) return `No references found for ${symbol || 'symbol'} at ${relPath}:${pos.line + 1}.`;
    const lines = await Promise.all(
      locs.slice(0, 35).map(async (loc) => {
        const refRel = vscode.workspace.asRelativePath(loc.uri, false);
        try {
          const refDoc = await vscode.workspace.openTextDocument(loc.uri);
          const snippet = refDoc.lineAt(loc.range.start.line).text.trim().slice(0, 120);
          return `${refRel}:${loc.range.start.line + 1} | ${snippet}`;
        } catch {
          return `${refRel}:${loc.range.start.line + 1}`;
        }
      })
    );
    return `References (${locs.length} total, showing ${lines.length}):\n${lines.join('\n')}`;
  }

  const defs = (await vscode.commands.executeCommand<Array<vscode.Location | vscode.LocationLink>>('vscode.executeDefinitionProvider', uri, pos)) || [];
  if (defs.length === 0) return `No definition found for ${symbol || 'symbol'} at ${relPath}:${pos.line + 1}.`;
  const first = defs[0];
  const targetUri = 'targetUri' in first ? first.targetUri : first.uri;
  const targetRange = 'targetSelectionRange' in first && first.targetSelectionRange ? first.targetSelectionRange : 'targetRange' in first ? first.targetRange : first.range;
  const defDoc = await vscode.workspace.openTextDocument(targetUri);
  const startL = Math.max(0, targetRange.start.line);
  const endL = Math.min(defDoc.lineCount - 1, startL + 6);
  const preview = Array.from({ length: endL - startL + 1 }, (_, i) => `${startL + i + 1}: ${defDoc.lineAt(startL + i).text}`).join('\n');
  return `Definition at ${vscode.workspace.asRelativePath(targetUri, false)}:${startL + 1}\n${preview}`;
}
