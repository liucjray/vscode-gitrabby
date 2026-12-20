import * as path from 'node:path';
import * as vscode from 'vscode';
import { diffOpened, setFileStepper } from '../diffNavigation';
import {
  commitFiles,
  loadCommitStatus,
  pushCurrentBranch,
  rollbackFiles,
} from '../git/commitService';
import { loadLocalChanges } from '../git/diffService';
import { discoverRepos, runGitText } from '../git/gitRunner';
import { RepoInfo } from '../git/types';
import { openLocalFileDiff, openWorkingTreeFile } from '../providers/gitReadonlyProvider';

type CommitMessage =
  | { type: 'ready' }
  | { type: 'refresh' }
  | { type: 'selectRepo'; repoId: string }
  | { type: 'openDiff'; repoId: string; path: string }
  | { type: 'openSource'; repoId: string; path: string }
  | { type: 'rollback'; repoId: string; paths: string[] }
  | {
      type: 'commit';
      repoId: string;
      paths: string[];
      message: string;
      amend: boolean;
      push: boolean;
    };

function errorText(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

/** Serves the Commit tab of one webview. */
export class CommitSession implements vscode.Disposable {
  private repos: RepoInfo[] = [];
  private activeRepoId: string | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private busy = false;
  private visible = true;
  private readonly disposables: vscode.Disposable[] = [];

  constructor(private webview: vscode.Webview | null) {
    // Working-tree edits do not touch .git, so watch the workspace itself.
    const watcher = vscode.workspace.createFileSystemWatcher('**/*');
    const changed = () => this.scheduleRefresh();
    this.disposables.push(
      watcher,
      watcher.onDidChange(changed),
      watcher.onDidCreate(changed),
      watcher.onDidDelete(changed),
      vscode.workspace.onDidSaveTextDocument(changed),
      vscode.workspace.onDidChangeWorkspaceFolders(changed),
      this.webview!.onDidReceiveMessage((msg: CommitMessage & { scope?: string }) => {
        if (msg.scope === 'commit') {
          void this.handle(msg);
        }
      }),
    );
  }

  public setVisible(visible: boolean): void {
    const shown = visible && !this.visible;
    this.visible = visible;
    if (shown) {
      this.scheduleRefresh();
    }
  }

  public dispose(): void {
    if (this.timer) {
      clearTimeout(this.timer);
    }
    this.disposables.splice(0).forEach((d) => d.dispose());
    this.webview = null;
  }

  private scheduleRefresh(): void {
    if (this.timer) {
      clearTimeout(this.timer);
    }
    this.timer = setTimeout(() => void this.refresh(), 500);
  }

  public async refresh(): Promise<void> {
    if (!this.webview || !this.visible || this.busy) {
      return;
    }
    try {
      this.repos = await discoverRepos(
        (vscode.workspace.workspaceFolders ?? []).map((f) => f.uri.fsPath),
      );
      const repo = this.repos.find((r) => r.id === this.activeRepoId) ?? this.repos[0];
      if (!repo) {
        this.post({ type: 'error', message: 'No Git repository found in the current workspace.' });
        return;
      }
      this.activeRepoId = repo.id;
      const status = await loadCommitStatus(repo.root);
      this.post({ type: 'status', repos: this.repos, repoId: repo.id, status });
    } catch (err: unknown) {
      this.post({ type: 'error', message: errorText(err) });
    }
  }

  private post(message: object): void {
    void this.webview?.postMessage({ ...message, scope: 'commit' });
  }

  private async handle(msg: CommitMessage): Promise<void> {
    if (msg.type === 'ready' || msg.type === 'refresh') {
      await this.refresh();
      return;
    }
    if (msg.type === 'selectRepo') {
      this.activeRepoId = msg.repoId;
      await this.refresh();
      return;
    }
    const repo = this.repos.find((r) => r.id === msg.repoId);
    if (!repo) {
      return;
    }
    try {
      if (msg.type === 'openDiff') {
        setFileStepper((direction) => this.post({ type: 'stepFile', direction }));
        await this.openDiff(repo.root, msg.path);
        await diffOpened();
      } else if (msg.type === 'openSource') {
        await openWorkingTreeFile(repo.root, msg.path);
      } else if (msg.type === 'rollback') {
        await this.rollback(repo.root, msg.paths);
      } else {
        await this.commit(repo.root, msg);
      }
    } catch (err: unknown) {
      this.post({ type: 'error', message: errorText(err) });
      await this.refresh();
    }
  }

  private async openDiff(repoRoot: string, filePath: string): Promise<void> {
    const { files } = await loadCommitStatus(repoRoot);
    const file = files.find((f) => f.path === filePath);
    if (!file) {
      return;
    }
    if (file.status === 'U') {
      await openWorkingTreeFile(repoRoot, file.path);
      return;
    }
    const head = (await runGitText(repoRoot, ['rev-parse', '-q', '--verify', 'HEAD']).catch(() => '')).trim();
    const tracked = head
      ? (await loadLocalChanges(repoRoot, head)).find((c) => (c.newPath ?? c.oldPath) === file.path)
      : undefined;
    // Unversioned files (and repos without commits) compare against an empty document.
    await openLocalFileDiff(
      repoRoot,
      head || '0000000000000000000000000000000000000000',
      tracked ?? {
        status: 'A',
        rawStatus: 'A',
        oldMode: '000000',
        newMode: '100644',
        oldOid: '0000000000000000000000000000000000000000',
        newOid: '0000000000000000000000000000000000000000',
        oldPath: null,
        newPath: file.path,
        displayPath: file.path,
      },
    );
  }

  private async rollback(repoRoot: string, paths: string[]): Promise<void> {
    const label = paths.length === 1 ? `'${path.basename(paths[0])}'` : `${paths.length} files`;
    const choice = await vscode.window.showWarningMessage(
      `Rollback ${label}?`,
      {
        modal: true,
        detail: 'Uncommitted changes in these files will be permanently lost. Newly added files are kept and become unversioned.',
      },
      'Rollback',
    );
    if (choice !== 'Rollback') {
      return;
    }
    await rollbackFiles(repoRoot, paths);
    await this.refresh();
  }

  private async commit(
    repoRoot: string,
    msg: Extract<CommitMessage, { type: 'commit' }>,
  ): Promise<void> {
    if (this.busy) {
      return;
    }
    this.busy = true;
    let committed = false;
    let error = '';
    try {
      await commitFiles(repoRoot, msg.paths, msg.message, msg.amend);
      committed = true;
      if (msg.push) {
        const status = await loadCommitStatus(repoRoot);
        const choice = await vscode.window.showInformationMessage(
          `Push '${status.branch}' to its remote?`,
          { modal: true },
          'Push',
        );
        if (choice === 'Push') {
          await pushCurrentBranch(repoRoot);
          void vscode.window.showInformationMessage('GitRabby: Committed and pushed.');
        } else {
          void vscode.window.showInformationMessage('GitRabby: Committed. Push cancelled.');
        }
      } else {
        void vscode.window.showInformationMessage('GitRabby: Committed.');
      }
    } catch (err: unknown) {
      error = committed ? `Committed, but push failed: ${errorText(err)}` : errorText(err);
    } finally {
      this.busy = false;
    }
    await this.refresh();
    this.post({ type: 'done', committed, error });
  }
}
