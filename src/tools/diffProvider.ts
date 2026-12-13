import * as vscode from 'vscode';

export class DiffContentProvider implements vscode.TextDocumentContentProvider {
  public static readonly scheme = 'studio-companion-diff';
  private readonly contents = new Map<string, string>();
  private readonly onDidChangeEmitter = new vscode.EventEmitter<vscode.Uri>();
  public readonly onDidChange = this.onDidChangeEmitter.event;
  private readonly maxEntries = 40;

  provideTextDocumentContent(uri: vscode.Uri): string {
    return this.contents.get(uri.toString()) ?? '';
  }

  setContent(id: string, content: string): vscode.Uri {
    const uri = vscode.Uri.parse(`${DiffContentProvider.scheme}:/${id}`);
    const key = uri.toString();
    if (this.contents.has(key)) this.contents.delete(key);
    this.contents.set(key, content);
    while (this.contents.size > this.maxEntries) {
      const oldest = this.contents.keys().next().value;
      if (!oldest) break;
      this.contents.delete(oldest);
    }
    this.onDidChangeEmitter.fire(uri);
    return uri;
  }

  clear(id: string): void {
    const uri = vscode.Uri.parse(`${DiffContentProvider.scheme}:/${id}`);
    this.contents.delete(uri.toString());
  }
}
