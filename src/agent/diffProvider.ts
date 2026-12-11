import * as vscode from 'vscode';

export class DiffContentProvider implements vscode.TextDocumentContentProvider {
  public static readonly scheme = 'studio-companion-diff';
  private readonly contents = new Map<string, string>();
  private readonly onDidChangeEmitter = new vscode.EventEmitter<vscode.Uri>();
  public readonly onDidChange = this.onDidChangeEmitter.event;

  provideTextDocumentContent(uri: vscode.Uri): string {
    return this.contents.get(uri.toString()) ?? '';
  }

  setContent(id: string, content: string): vscode.Uri {
    const uri = vscode.Uri.parse(`${DiffContentProvider.scheme}:/${id}`);
    this.contents.set(uri.toString(), content);
    this.onDidChangeEmitter.fire(uri);
    return uri;
  }

  clear(id: string): void {
    const uri = vscode.Uri.parse(`${DiffContentProvider.scheme}:/${id}`);
    this.contents.delete(uri.toString());
  }
}
