import * as vscode from 'vscode';

export class AttentionNotifier implements vscode.Disposable {
  private readonly statusBar: vscode.StatusBarItem;
  private view?: vscode.WebviewView;
  private hasUnread = false;

  constructor(private readonly postToWebview: (msg: unknown) => void) {
    this.statusBar = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 120);
    this.statusBar.command = 'studioCompanion.openChat';
  }

  public attachView(view: vscode.WebviewView): vscode.Disposable {
    this.view = view;
    return view.onDidChangeVisibility(() => {
      if (view.visible) this.clear();
    });
  }

  public clear(): void {
    if (!this.hasUnread) return;
    this.hasUnread = false;
    this.statusBar.hide();
    if (this.view) this.view.badge = undefined;
    this.postToWebview({ type: 'clearAttention' });
  }

  public async notify(
    level: 'info' | 'warn',
    message: string,
    actionLabel?: string,
    onAction?: () => void
  ): Promise<void> {
    const needsAction = level === 'warn' || Boolean(actionLabel);
    const shortMsg = message.replace(/^Studio Companion[:\s—-]+/i, '').slice(0, 64);

    this.hasUnread = true;
    this.statusBar.text = `$(bell-dot) Studio Companion: ${shortMsg}`;
    this.statusBar.tooltip = `${message} (Click to open Studio Companion)`;
    this.statusBar.backgroundColor = needsAction
      ? new vscode.ThemeColor('statusBarItem.warningBackground')
      : undefined;
    this.statusBar.show();

    if (this.view) {
      this.view.badge = { value: 1, tooltip: message };
      if (needsAction && !this.view.visible) {
        this.view.show?.(true);
      }
    }

    this.postToWebview({ type: 'attentionAlert', level, message, needsAction });

    const showToast = needsAction ? vscode.window.showWarningMessage : vscode.window.showInformationMessage;
    const picked = actionLabel ? await showToast(message, actionLabel) : await showToast(message);
    if (picked) {
      this.clear();
      if (picked === actionLabel && onAction) onAction();
    }
  }

  public dispose(): void {
    this.statusBar.dispose();
  }
}
