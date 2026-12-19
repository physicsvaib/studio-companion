import * as vscode from 'vscode';
import { EditorHost } from '../../core/host/runtimeHost';
import { DiffContentProvider } from '../../tools/diffProvider';
import { findEditorReferences, getEditorDefinition, getEditorSymbols, resolveEditorUri } from './vscodeEditorNav';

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
    getSymbols: getEditorSymbols,
    findReferences: findEditorReferences,
    getDefinition: getEditorDefinition,
    async findFiles(glob: string, exclude: string, limit: number): Promise<string[]> {
      const uris = await vscode.workspace.findFiles(glob, exclude, limit);
      return uris.map((u) => vscode.workspace.asRelativePath(u, false)).sort();
    },
    async openDiff(leftId: string, leftText: string, rightPath: string, title: string): Promise<void> {
      const rightUri = resolveEditorUri(rightPath);
      if (!rightUri) return;
      const leftUri = dp.setContent(leftId, leftText);
      await vscode.commands.executeCommand('vscode.diff', leftUri, rightUri, title);
    },
    async openDiffProposed(leftPath: string | null, rightId: string, rightText: string, title: string): Promise<void> {
      const leftUri = leftPath ? resolveEditorUri(leftPath) : null;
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
