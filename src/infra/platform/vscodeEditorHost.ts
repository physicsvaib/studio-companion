import * as vscode from 'vscode';
import * as path from 'path';
import { EditorHost } from '../../core/host/runtimeHost';
import { DiffContentProvider } from '../../tools/diffProvider';

function resolveUri(relPath: string): vscode.Uri | null {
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

export function createVscodeEditorHost(diffProvider?: DiffContentProvider): EditorHost {
  const dp = diffProvider ?? new DiffContentProvider();
  return {
    getDiagnostics(filterPath?: string): string[] {
      const out: string[] = [];
      for (const [uri, diags] of vscode.languages.getDiagnostics()) {
        const rel = vscode.workspace.asRelativePath(uri, false);
        if (filterPath && rel !== filterPath) continue;
        for (const d of diags) {
          out.push(`${rel}:${d.range.start.line + 1}: [${vscode.DiagnosticSeverity[d.severity]}] ${d.message}`);
        }
      }
      return out;
    },
    async getSymbols(relPath: string): Promise<string[]> {
      const uri = resolveUri(relPath);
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
    },
    async findReferences(relPath: string, line: number, symbol?: string): Promise<string> {
      const uri = resolveUri(relPath);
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
    },
    async getDefinition(relPath: string, line: number, symbol?: string): Promise<string> {
      const uri = resolveUri(relPath);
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
    },
    async findFiles(glob: string, exclude: string, limit: number): Promise<string[]> {
      const uris = await vscode.workspace.findFiles(glob, exclude, limit);
      return uris.map((u) => vscode.workspace.asRelativePath(u, false)).sort();
    },
    async openDiff(leftId: string, leftText: string, rightPath: string, title: string): Promise<void> {
      const rightUri = resolveUri(rightPath);
      if (!rightUri) return;
      const leftUri = dp.setContent(leftId, leftText);
      await vscode.commands.executeCommand('vscode.diff', leftUri, rightUri, title);
    },
    async openDiffProposed(leftPath: string | null, rightId: string, rightText: string, title: string): Promise<void> {
      const leftUri = leftPath ? resolveUri(leftPath) : null;
      const lUri = leftUri ?? dp.setContent(`empty_${rightId}`, '');
      const rUri = dp.setContent(rightId, rightText);
      await vscode.commands.executeCommand('vscode.diff', lUri, rUri, title);
    },
    getActiveEditorContext() {
      const ed = vscode.window.activeTextEditor;
      const openFiles = Array.from(new Set(vscode.window.tabGroups.all.flatMap((g) => g.tabs)
        .map((t) => (t.input as { uri?: vscode.Uri } | undefined)?.uri)
        .filter((u): u is vscode.Uri => Boolean(u && u.scheme === 'file'))
        .map((u) => vscode.workspace.asRelativePath(u, false))));
      if (!ed || ed.document.uri.scheme !== 'file') return { openFiles };
      const sel = !ed.selection.isEmpty ? ed.document.getText(ed.selection) : undefined;
      return { relPath: vscode.workspace.asRelativePath(ed.document.uri, false), languageId: ed.document.languageId, selection: sel, openFiles };
    },
  };
}
