import * as vscode from 'vscode';
import { openWorkingTreeFile } from '../providers/gitReadonlyProvider';
import { resolveReadonlyUriToWorkingTree } from '../providers/readonlyUri';
import { GitLogController, GitLogViewProvider } from '../webview/gitLogController';

export class GitLogPanelManager implements vscode.Disposable {
  private panel: vscode.WebviewPanel | null = null;
  private controller: GitLogController | null = null;

  public openOrReveal(extensionUri: vscode.Uri): void {
    if (this.panel) {
      this.panel.reveal(vscode.ViewColumn.Active);
      return;
    }

    const panel = vscode.window.createWebviewPanel(
      'gitrabby.logPanel',
      'GitRabby',
      vscode.ViewColumn.Active,
      {
        enableScripts: true,
        retainContextWhenHidden: true,
        localResourceRoots: [extensionUri],
      },
    );

    const controller = new GitLogController();
    controller.kind = 'panel';
    controller.attachWebview(panel.webview);
    controller.setVisible(panel.visible);

    panel.onDidChangeViewState((e) => {
      controller.setVisible(e.webviewPanel.visible);
    });

    panel.onDidDispose(() => {
      controller.dispose();
      this.controller = null;
      this.panel = null;
    });

    this.panel = panel;
    this.controller = controller;
  }

  public async refresh(): Promise<void> {
    if (this.controller) {
      await this.controller.refresh();
    }
  }

  public dispose(): void {
    this.controller?.dispose();
    this.panel?.dispose();
    this.controller = null;
    this.panel = null;
  }
}

export function registerCommands(
  context: vscode.ExtensionContext,
  panelManager: GitLogPanelManager,
  viewProvider: GitLogViewProvider,
): void {
  context.subscriptions.push(
    vscode.commands.registerCommand('gitrabby.open', async () => {
      const cfg = vscode.workspace.getConfiguration('gitrabby');
      const location = cfg.get<string>('openLocation') ?? 'panel';
      if (location === 'panel') {
        await vscode.commands.executeCommand('gitrabby.logView.focus');
      } else {
        panelManager.openOrReveal(context.extensionUri);
      }
    }),
    vscode.commands.registerCommand('gitrabby.focusEditorPanel', () => panelManager.openOrReveal(context.extensionUri)),
    vscode.commands.registerCommand('gitrabby.focusPanel', async () => {
      await vscode.commands.executeCommand('gitrabby.logView.focus');
    }),
    vscode.commands.registerCommand('gitrabby.refresh', async () => {
      await Promise.all([panelManager.refresh(), viewProvider.refresh()]);
    }),
    vscode.commands.registerCommand('gitrabby.jumpToSource', async () => {
      let target = null;
      const activeUri = vscode.window.activeTextEditor?.document.uri;
      if (activeUri) {
        target = resolveReadonlyUriToWorkingTree(activeUri);
      }
      if (!target) {
        const activeInput = vscode.window.tabGroups.activeTabGroup.activeTab?.input;
        if (activeInput instanceof vscode.TabInputTextDiff) {
          target =
            resolveReadonlyUriToWorkingTree(activeInput.modified) ??
            resolveReadonlyUriToWorkingTree(activeInput.original);
        }
      }
      if (target) {
        await openWorkingTreeFile(target.repoRoot, target.relPath);
      }
    }),
  );
}
