import * as vscode from 'vscode';
import { registerBlame } from './blameAnnotations';
import { registerDiffNavigation } from './diffNavigation';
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
    vscode.window.registerWebviewViewProvider('gitrabby.logView', viewProvider, {
      webviewOptions: { retainContextWhenHidden: true },
    }),
  );

  registerCommands(context, panelManager, viewProvider);
  registerDiffNavigation(context);
  registerBlame(context);
}

export function deactivate(): void {
  // Subscriptions are disposed automatically by VS Code.
}
