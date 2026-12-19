import * as vscode from 'vscode';
import { failLoudly } from '../../core/logging/logger';
import { ProviderContext, createRouterHost } from '../controllers/providerHosts';
import { getActiveSelection } from '../workspace/editorContext';
import { AttentionNotifier } from './attentionNotifier';
import { routeWebviewMessage } from './messageRouter';
import { initializeSidebarView, SidebarLifecycleDeps } from './sidebarLifecycle';
import { getWebviewHtml } from './webviewHtml';

export interface SidebarWebviewMountDeps {
  webviewView: vscode.WebviewView;
  extensionUri: vscode.Uri;
  attention: AttentionNotifier;
  disposables: vscode.Disposable[];
  getProviderContext: () => ProviderContext;
  getLifecycleDeps: () => SidebarLifecycleDeps;
  post: (msg: unknown) => void;
}

export function mountSidebarWebview(deps: SidebarWebviewMountDeps): void {
  const { webviewView, extensionUri, attention, disposables } = deps;
  webviewView.webview.options = { enableScripts: true, localResourceRoots: [vscode.Uri.joinPath(extensionUri, 'dist')] };
  webviewView.webview.html = getWebviewHtml(webviewView.webview, extensionUri);
  disposables.push(attention.attachView(webviewView));
  const routerHost = createRouterHost(deps.getProviderContext(), () => initializeSidebarView(deps.getLifecycleDeps()));
  webviewView.webview.onDidReceiveMessage(async (msg) => {
    attention.clear();
    try {
      await routeWebviewMessage(routerHost, msg as Record<string, unknown>);
    } catch (err) {
      failLoudly(`WebviewMessage:${String(msg?.type || 'unknown')}`, `Failed handling "${String(msg?.type || 'unknown')}"`, err, { postToWebview: deps.post });
    }
  });
}

export function attachActiveEditorSelection(post: (msg: unknown) => void): void {
  const sel = getActiveSelection();
  if (!sel) { vscode.window.showInformationMessage('Select some code in an editor first.'); return; }
  post({ type: 'selectionAttached', selection: sel });
}
