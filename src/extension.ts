import * as vscode from 'vscode';
import { GitLogPanelManager, registerCommands } from './commands/registerCommands';
import {
  GIT_READONLY_SCHEME,
  GitReadonlyContentProvider,
} from './providers/gitReadonlyProvider';
import { GitLogViewProvider } from './webview/gitLogController';

export function activate(context: vscode.ExtensionContext): void {
  const readonlyProvider = new GitReadonlyContentProvider();
  const panelManager = new GitLogPanelManager();
  const viewProvider = new GitLogViewProvider();

  context.subscriptions.push(
    readonlyProvider,
    panelManager,
    vscode.workspace.registerTextDocumentContentProvider(
      GIT_READONLY_SCHEME,
      readonlyProvider,
    ),
    vscode.window.registerWebviewViewProvider('gitGraph.logView', viewProvider, {
      webviewOptions: { retainContextWhenHidden: true },
    }),
  );

  registerCommands(context, panelManager, viewProvider);
}

export function deactivate(): void {
  // Subscriptions are disposed automatically by VS Code.
}
