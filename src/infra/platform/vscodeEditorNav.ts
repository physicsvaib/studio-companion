import * as vscode from 'vscode';
import * as path from 'path';

export function resolveEditorUri(relPath: string): vscode.Uri | null {
  const root = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
  if (!root || !relPath) return null;
  const resolved = path.resolve(root, relPath);
  if (resolved !== root && !resolved.startsWith(root + path.sep)) return null;
  return vscode.Uri.file(resolved);
}

function findPos(doc: vscode.TextDocument, lineNum: number, symbol?: string): vscode.Position {
  const zeroLine = Math.max(0, Math.min(doc.lineCount - 1, Math.floor(lineNum) - 1));
  const lineText = doc.lineAt(zeroLine).text;
  const col = symbol ? Math.max(0, lineText.indexOf(symbol)) : Math.max(0, lineText.search(/\S/));
  return new vscode.Position(zeroLine, col);
}

export async function getEditorSymbols(relPath: string): Promise<string[]> {
  const uri = resolveEditorUri(relPath);
  if (!uri) return [];
  const symbols = await vscode.commands.executeCommand<vscode.DocumentSymbol[]>('vscode.executeDocumentSymbolProvider', uri);
  if (!symbols?.length) return [];
  const lines: string[] = [];
  const walk = (items: vscode.DocumentSymbol[], depth = 0) => {
    for (const s of items) {
      lines.push(`${'  '.repeat(depth)}${vscode.SymbolKind[s.kind]} ${s.name} (L${s.range.start.line + 1}-${s.range.end.line + 1})`);
      if (s.children.length) walk(s.children, depth + 1);
    }
  };
  walk(symbols);
  return lines;
}

export async function findEditorReferences(relPath: string, line: number, symbol?: string): Promise<string> {
  const uri = resolveEditorUri(relPath);
  if (!uri) return `Tool error: Invalid workspace path "${relPath}".`;
  const doc = await vscode.workspace.openTextDocument(uri);
  const pos = findPos(doc, line, symbol);
  const locs = (await vscode.commands.executeCommand<vscode.Location[]>('vscode.executeReferenceProvider', uri, pos)) || [];
  if (!locs.length) return `No references found for ${symbol || 'symbol'} at ${relPath}:${pos.line + 1}.`;
  const lines = await Promise.all(locs.slice(0, 35).map(async (loc) => {
    const refRel = vscode.workspace.asRelativePath(loc.uri, false);
    try {
      const refDoc = await vscode.workspace.openTextDocument(loc.uri);
      return `${refRel}:${loc.range.start.line + 1} | ${refDoc.lineAt(loc.range.start.line).text.trim().slice(0, 120)}`;
    } catch { return `${refRel}:${loc.range.start.line + 1}`; }
  }));
  return `References (${locs.length} total, showing ${lines.length}):\n${lines.join('\n')}`;
}

export async function getEditorDefinition(relPath: string, line: number, symbol?: string): Promise<string> {
  const uri = resolveEditorUri(relPath);
  if (!uri) return `Tool error: Invalid workspace path "${relPath}".`;
  const doc = await vscode.workspace.openTextDocument(uri);
  const pos = findPos(doc, line, symbol);
  const defs = (await vscode.commands.executeCommand<Array<vscode.Location | vscode.LocationLink>>('vscode.executeDefinitionProvider', uri, pos)) || [];
  if (!defs.length) return `No definition found for ${symbol || 'symbol'} at ${relPath}:${pos.line + 1}.`;
  const first = defs[0];
  const targetUri = 'targetUri' in first ? first.targetUri : first.uri;
  const targetRange = 'targetSelectionRange' in first && first.targetSelectionRange ? first.targetSelectionRange : 'targetRange' in first ? first.targetRange : first.range;
  const defDoc = await vscode.workspace.openTextDocument(targetUri);
  const startL = Math.max(0, targetRange.start.line);
  const endL = Math.min(defDoc.lineCount - 1, startL + 6);
  const preview = Array.from({ length: endL - startL + 1 }, (_, i) => `${startL + i + 1}: ${defDoc.lineAt(startL + i).text}`).join('\n');
  return `Definition at ${vscode.workspace.asRelativePath(targetUri, false)}:${startL + 1}\n${preview}`;
}
