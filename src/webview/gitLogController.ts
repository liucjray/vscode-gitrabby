import * as path from 'node:path';
import * as vscode from 'vscode';
import { CommitSession } from './commitController';
import { diffOpened, setFileStepper } from '../diffNavigation';
import { loadChanges, loadCommitDetails, loadMultiCommitChanges, loadLocalChanges } from '../git/diffService';
import { discoverRepos } from '../git/gitRunner';
import { computeGraphLayout } from '../git/graphLayout';
import { DEFAULT_HISTORY_LIMIT, loadAuthors, loadCommits, loadRefs } from '../git/logParser';
import { RepoWatcher } from '../git/repoWatcher';
import { LogFilter, RepoInfo } from '../git/types';
import { openCommitFileDiff, openLocalFileDiff, openWorkingTreeFile } from '../providers/gitReadonlyProvider';
import {
  abortRebase,
  abortRevert,
  continueRebase,
  continueRevert,
  dropCommits,
  getOperationState,
  inspectDropSelection,
  inspectResetTarget,
  inspectRevertSelection,
  inspectSquashSelection,
  resetBranch,
  createTag,
  checkoutRef,
  renameBranch,
  validateBranchName,
  revertCommits,
  squashCommits,
} from '../git/writeService';
import { HostToWebviewMessage, WebviewToHostMessage } from './protocol';
import { createNonce, renderWebviewHtml } from './webviewHtml';

const controllers = new Set<GitLogController>();

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Selects a commit in a Git Log that is already open, preferring the one on
 * screen. A new Log is only opened when none exists.
 */
export async function revealCommitInLog(oid: string, repoRoot: string): Promise<void> {
  const choose = () => {
    const all = [...controllers];
    return all.find((c) => c.visible) ?? all.find((c) => c.kind === 'view') ?? all[0];
  };

  let target = choose();
  if (target) {
    await vscode.commands.executeCommand(
      target.kind === 'view' ? 'gitrabby.logView.focus' : 'gitrabby.focusEditorPanel',
    );
  } else {
    await vscode.commands.executeCommand('gitrabby.open');
    for (let i = 0; i < 30 && !choose(); i += 1) {
      await pause(100);
    }
    target = choose();
  }
  for (let i = 0; i < 30 && target && !target.ready; i += 1) {
    await pause(100);
  }
  await target?.revealCommit(oid, repoRoot);
}

export class GitLogController implements vscode.Disposable {
  public ready = false;
  /** Where this Log lives: the bottom panel view or an editor tab. */
  public kind: 'view' | 'panel' = 'view';

  public get visible(): boolean {
    return this.isVisible;
  }
  private commitSession: CommitSession | null = null;
  private readonly disposables: vscode.Disposable[] = [];
  private repos: RepoInfo[] = [];
  private activeRepoId: string | null = null;
  private lastFilter: LogFilter = {};
  private webview: vscode.Webview | null = null;
  private watcher: RepoWatcher | null = null;
  private isVisible = true;
  private pendingRefresh = false;
  private refreshInFlight = false;
  private refreshQueued = false;

  private pendingDiff: Promise<void> = Promise.resolve();

  /** Runs diff openings one after another and reports failures in the webview. */
  private runDiff(task: () => Promise<void>): Promise<void> {
    const run = async (): Promise<void> => {
      try {
        await task();
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err);
        this.post({ type: 'error', message });
      }
    };
    this.pendingDiff = this.pendingDiff.then(run);
    return this.pendingDiff;
  }

  public async revealCommit(oid: string, repoRoot: string): Promise<void> {
    const target = this.repos.find((r) => path.resolve(r.root) === path.resolve(repoRoot));
    const reload = !!target && target.id !== this.activeRepoId;
    if (target && reload) {
      this.activeRepoId = target.id;
      this.lastFilter = {};
    }
    this.post({ type: 'revealCommit', oid, reload });
    if (reload) {
      await this.initializeRepos(true);
    }
  }

  public attachWebview(webview: vscode.Webview): void {
    controllers.add(this);
    this.webview = webview;
    webview.options = {
      enableScripts: true,
    };

    const nonce = createNonce();
    webview.html = renderWebviewHtml(webview.cspSource, nonce);

    const sub = webview.onDidReceiveMessage((msg: WebviewToHostMessage & { scope?: string }) => {
      // Messages from the Commit tab are handled by its own session.
      if (msg.scope !== 'commit') {
        void this.handleMessage(msg);
      }
    });
    this.commitSession = new CommitSession(webview);
    this.disposables.push(this.commitSession);
    const cfgSub = vscode.workspace.onDidChangeConfiguration((e) => {
      if (
        e.affectsConfiguration('gitrabby.autoRefresh') ||
        e.affectsConfiguration('gitrabby.autoRefreshIntervalSeconds')
      ) {
        void this.setupWatcher();
      }
    });
    this.disposables.push(sub, cfgSub);
  }

  public setVisible(visible: boolean): void {
    this.isVisible = visible;
    this.commitSession?.setVisible(visible);
    if (visible && this.pendingRefresh) {
      this.pendingRefresh = false;
      void this.refreshFromWatcher();
    }
  }

  private async setupWatcher(): Promise<void> {
    this.watcher?.dispose();
    this.watcher = null;

    if (!this.activeRepoId) {
      return;
    }
    const repo = this.repos.find((r) => r.id === this.activeRepoId);
    if (!repo) {
      return;
    }

    const cfg = vscode.workspace.getConfiguration('gitrabby');
    const autoRefresh = cfg.get<boolean>('autoRefresh') ?? true;
    const intervalSeconds = cfg.get<number>('autoRefreshIntervalSeconds') ?? 0;

    if (!autoRefresh && intervalSeconds <= 0) {
      return;
    }

    const watcher = new RepoWatcher({
      repoRoot: repo.root,
      enabled: autoRefresh,
      intervalSeconds,
      onChange: () => {
        if (!this.isVisible) {
          this.pendingRefresh = true;
          return;
        }
        void this.refreshFromWatcher();
      },
    });
    this.watcher = watcher;
    await watcher.start();
  }

  private async refreshFromWatcher(): Promise<void> {
    if (!this.activeRepoId) {
      return;
    }
    if (this.refreshInFlight) {
      this.refreshQueued = true;
      return;
    }
    this.refreshInFlight = true;
    try {
      await this.loadRepoData(this.activeRepoId, this.lastFilter);
    } finally {
      this.refreshInFlight = false;
      if (this.refreshQueued) {
        this.refreshQueued = false;
        if (this.isVisible) {
          void this.refreshFromWatcher();
        } else {
          this.pendingRefresh = true;
        }
      }
    }
  }

  public async refresh(): Promise<void> {
    await this.initializeRepos(true);
  }

  private post(message: HostToWebviewMessage): void {
    if (this.webview) {
      void this.webview.postMessage(message);
    }
  }

  private getHistoryLimit(): number {
    const cfg = vscode.workspace.getConfiguration('gitrabby');
    const configured = cfg.get<number>('historyLimit');
    return configured && configured > 0 ? configured : DEFAULT_HISTORY_LIMIT;
  }

  private async initializeRepos(keepActive = false): Promise<void> {
    const folders = (vscode.workspace.workspaceFolders ?? []).map((f) => f.uri.fsPath);
    this.repos = await discoverRepos(folders);

    if (!keepActive || !this.activeRepoId || !this.repos.some((r) => r.id === this.activeRepoId)) {
      this.activeRepoId = this.repos[0]?.id ?? null;
    }

    this.post({
      type: 'init',
      repos: this.repos,
      activeRepoId: this.activeRepoId,
    });

    if (this.activeRepoId) {
      await Promise.all([
        this.loadRepoData(this.activeRepoId, this.lastFilter),
        this.setupWatcher(),
      ]);
    } else {
      await this.setupWatcher();
      this.post({
        type: 'error',
        message: 'No Git repository found in the current workspace.',
      });
    }
    this.ready = true;
  }

  private async loadRepoData(repoId: string, filter: LogFilter): Promise<void> {
    const repo = this.repos.find((r) => r.id === repoId);
    if (!repo) {
      return;
    }

    try {
      const limit = filter.limit ?? this.getHistoryLimit();
      const effectiveFilter: LogFilter = { ...filter, limit };
      this.lastFilter = effectiveFilter;

      const [snapshot, authorsData, log, opState] = await Promise.all([
        loadRefs(repo.root),
        loadAuthors(repo.root),
        loadCommits(repo.root, effectiveFilter),
        getOperationState(repo.root),
      ]);

      const layout = computeGraphLayout(log.commits);
      this.post({
        type: 'operationState',
        repoId,
        state: opState,
      });
      this.post({
        type: 'refsLoaded',
        repoId,
        snapshot,
      });
      this.post({
        type: 'authorsLoaded',
        repoId,
        authors: authorsData.authors,
        currentUser: authorsData.currentUser,
      });
      this.post({
        type: 'logLoaded',
        repoId,
        result: {
          commits: log.commits,
          layout,
          limited: log.limited,
        },
        filter: effectiveFilter,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      this.post({ type: 'error', message });
    }
  }

  private async handleMessage(msg: WebviewToHostMessage): Promise<void> {
    switch (msg.type) {
      case 'ready':
        await this.initializeRepos(false);
        break;

      case 'selectRepo':
        this.activeRepoId = msg.repoId;
        this.lastFilter = {};
        await Promise.all([this.loadRepoData(msg.repoId, {}), this.setupWatcher()]);
        break;

      case 'loadLog':
        await this.loadRepoData(msg.repoId, msg.filter);
        break;

      case 'selectCommit': {
        const repo = this.repos.find((r) => r.id === msg.repoId);
        if (!repo) {
          return;
        }
        try {
          const [details, changes] = await Promise.all([
            loadCommitDetails(repo.root, msg.oid),
            loadChanges(repo.root, msg.oid, msg.parents, msg.parentOid),
          ]);
          const activeParentOid =
            msg.parentOid ?? (msg.parents.length > 0 ? msg.parents[0] : undefined);
          this.post({
            type: 'commitDetailsLoaded',
            repoId: msg.repoId,
            details,
            changes,
            activeParentOid,
          });
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : String(err);
          this.post({ type: 'error', message });
        }
        break;
      }

      case 'selectCommits': {
        const repo = this.repos.find((r) => r.id === msg.repoId);
        if (!repo || msg.commits.length < 2) {
          return;
        }
        try {
          const result = await loadMultiCommitChanges(repo.root, msg.commits);
          this.post({
            type: 'multiCommitDetailsLoaded',
            repoId: msg.repoId,
            commits: msg.commits.map((c) => ({
              oid: c.oid,
              shortOid: c.shortOid ?? c.oid.slice(0, 7),
              subject: c.subject ?? '',
            })),
            baseOid: result.baseOid,
            targetOid: result.targetOid,
            changes: result.changes,
          });
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : String(err);
          this.post({ type: 'error', message });
        }
        break;
      }

      case 'openDiff': {
        const repo = this.repos.find((r) => r.id === msg.repoId);
        if (!repo) {
          return;
        }
        await this.runDiff(async () => {
          this.followDiff();
          await openCommitFileDiff(repo.root, msg.commitOid, msg.parentOid, msg.change);
          await diffOpened();
        });
        break;
      }

      case 'compareWithLocal': {
        const repo = this.repos.find((r) => r.id === msg.repoId);
        if (!repo) {
          return;
        }
        try {
          const changes = await loadLocalChanges(repo.root, msg.oid);
          this.post({ type: 'localCompareLoaded', repoId: msg.repoId, oid: msg.oid, changes });
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : String(err);
          this.post({ type: 'error', message });
        }
        break;
      }

      case 'openLocalDiff': {
        const repo = this.repos.find((r) => r.id === msg.repoId);
        if (!repo) {
          return;
        }
        await this.runDiff(async () => {
          this.followDiff();
          await openLocalFileDiff(repo.root, msg.commitOid, msg.change);
          await diffOpened();
        });
        break;
      }

      case 'openSourceFile': {
        const repo = this.repos.find((r) => r.id === msg.repoId);
        if (!repo) {
          return;
        }
        try {
          // A double-click opens the diff first; wait so the source file ends up on top.
          await this.pendingDiff;
          const relPath = msg.change.newPath || msg.change.oldPath || msg.change.displayPath;
          await openWorkingTreeFile(repo.root, relPath);
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : String(err);
          this.post({ type: 'error', message });
        }
        break;
      }

      case 'refresh':
        if (msg.repoId) {
          this.activeRepoId = msg.repoId;
        }
        if (msg.filter) {
          this.lastFilter = msg.filter;
        }
        await this.initializeRepos(true);
        break;

      case 'inspectReset': {
        const repo = this.repos.find((r) => r.id === msg.repoId);
        if (!repo) {
          return;
        }
        try {
          const inspection = await inspectResetTarget(repo.root, msg.targetOid);
          this.post({ type: 'resetInspected', repoId: msg.repoId, inspection });
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : String(err);
          this.post({ type: 'error', message });
        }
        break;
      }

      case 'executeReset': {
        const repo = this.repos.find((r) => r.id === msg.repoId);
        if (!repo) {
          return;
        }
        try {
          await resetBranch(repo.root, msg.targetOid, msg.mode);
          this.post({
            type: 'resetCompleted',
            repoId: msg.repoId,
            targetOid: msg.targetOid,
            mode: msg.mode,
          });
          await this.loadRepoData(msg.repoId, this.lastFilter);
          void vscode.window.showInformationMessage(
            `GitRabby: Reset branch (${msg.mode}) to ${msg.targetOid.slice(0, 7)}.`,
          );
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : String(err);
          this.post({ type: 'error', message });
        }
        break;
      }

      case 'createTag': {
        const repo = this.repos.find((r) => r.id === msg.repoId);
        if (!repo) {
          return;
        }
        try {
          await createTag(repo.root, msg.name, msg.targetOid);
          this.post({
            type: 'tagResult',
            repoId: msg.repoId,
            result: { status: 'ok', message: '' },
          });
          await this.loadRepoData(msg.repoId, this.lastFilter);
          void vscode.window.showInformationMessage(
            `GitRabby: Created tag '${msg.name}' at ${msg.targetOid.slice(0, 7)}.`,
          );
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : String(err);
          this.post({ type: 'tagResult', repoId: msg.repoId, result: { status: 'error', message } });
        }
        break;
      }

      case 'checkoutRef': {
        const repo = this.repos.find((r) => r.id === msg.repoId);
        if (!repo) {
          return;
        }
        try {
          const name = await checkoutRef(repo.root, msg.fullName);
          await this.loadRepoData(msg.repoId, this.lastFilter);
          void vscode.window.showInformationMessage(`GitRabby: Checked out '${name}'.`);
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : String(err);
          this.post({ type: 'error', message });
        }
        break;
      }

      case 'renameBranch': {
        const repo = this.repos.find((r) => r.id === msg.repoId);
        const oldName = /^refs\/heads\/(.+)$/.exec(msg.fullName)?.[1];
        if (!repo || !oldName) {
          return;
        }
        const newName = await vscode.window.showInputBox({
          title: `Rename branch '${oldName}'`,
          prompt: 'New branch name',
          value: oldName,
          valueSelection: [0, oldName.length],
          validateInput: async (value) => {
            const name = value.trim();
            if (!name || name === oldName) {
              return undefined;
            }
            return (await validateBranchName(repo.root, name)) ?? undefined;
          },
        });
        const trimmed = newName?.trim();
        if (!trimmed || trimmed === oldName) {
          break;
        }
        try {
          await renameBranch(repo.root, oldName, trimmed);
          const newFullName = `refs/heads/${trimmed}`;
          // Keep a branch filter pointing at the renamed branch.
          this.lastFilter = {
            ...this.lastFilter,
            refs: this.lastFilter.refs?.map((r) => (r === msg.fullName ? newFullName : r)),
          };
          this.post({ type: 'branchRenamed', repoId: msg.repoId, oldFullName: msg.fullName, newFullName });
          await this.loadRepoData(msg.repoId, this.lastFilter);
          void vscode.window.showInformationMessage(`GitRabby: Renamed '${oldName}' to '${trimmed}'.`);
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : String(err);
          this.post({ type: 'error', message });
        }
        break;
      }

      case 'inspectSquash': {
        const repo = this.repos.find((r) => r.id === msg.repoId);
        if (!repo) {
          return;
        }
        try {
          const inspection = await inspectSquashSelection(repo.root, msg.selectedOids);
          this.post({ type: 'squashInspected', repoId: msg.repoId, inspection });
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : String(err);
          this.post({ type: 'error', message });
        }
        break;
      }

      case 'executeSquash': {
        const repo = this.repos.find((r) => r.id === msg.repoId);
        if (!repo) {
          return;
        }
        try {
          const result = await squashCommits(repo.root, msg.selectedOids, msg.message, {
            autostash: msg.autostash,
          });
          this.post({ type: 'squashResult', repoId: msg.repoId, result });
          await this.loadRepoData(msg.repoId, this.lastFilter);
          if (result.status === 'ok') {
            void vscode.window.showInformationMessage(`GitRabby: ${result.message}`);
          } else if (result.status === 'conflict') {
            void vscode.window.showWarningMessage(`GitRabby: ${result.message}`);
          }
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : String(err);
          this.post({ type: 'error', message });
        }
        break;
      }

      case 'continueRebase': {
        const repo = this.repos.find((r) => r.id === msg.repoId);
        if (!repo) {
          return;
        }
        try {
          const result = await continueRebase(repo.root);
          await this.loadRepoData(msg.repoId, this.lastFilter);
          if (result.status === 'ok') {
            void vscode.window.showInformationMessage(`GitRabby: ${result.message}`);
          } else {
            this.post({ type: 'error', message: result.message });
          }
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : String(err);
          this.post({ type: 'error', message });
        }
        break;
      }

      case 'abortRebase': {
        const repo = this.repos.find((r) => r.id === msg.repoId);
        if (!repo) {
          return;
        }
        try {
          await abortRebase(repo.root);
          await this.loadRepoData(msg.repoId, this.lastFilter);
          void vscode.window.showInformationMessage('GitRabby: Rebase aborted.');
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : String(err);
          this.post({ type: 'error', message });
        }
        break;
      }

      case 'inspectRevert': {
        const repo = this.repos.find((r) => r.id === msg.repoId);
        if (!repo) {
          return;
        }
        try {
          const inspection = await inspectRevertSelection(repo.root, msg.selectedOids);
          this.post({ type: 'revertInspected', repoId: msg.repoId, inspection });
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : String(err);
          this.post({ type: 'error', message });
        }
        break;
      }

      case 'executeRevert': {
        const repo = this.repos.find((r) => r.id === msg.repoId);
        if (!repo) {
          return;
        }
        try {
          const result = await revertCommits(repo.root, msg.selectedOids, {
            noCommit: msg.noCommit,
            mainline: msg.mainline,
          });
          this.post({ type: 'revertResult', repoId: msg.repoId, result });
          await this.loadRepoData(msg.repoId, this.lastFilter);
          if (result.status === 'ok') {
            void vscode.window.showInformationMessage(`GitRabby: ${result.message}`);
          } else if (result.status === 'conflict') {
            void vscode.window.showWarningMessage(`GitRabby: ${result.message}`);
          }
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : String(err);
          this.post({ type: 'error', message });
        }
        break;
      }

      case 'continueRevert': {
        const repo = this.repos.find((r) => r.id === msg.repoId);
        if (!repo) {
          return;
        }
        try {
          const result = await continueRevert(repo.root);
          await this.loadRepoData(msg.repoId, this.lastFilter);
          if (result.status === 'ok') {
            void vscode.window.showInformationMessage(`GitRabby: ${result.message}`);
          } else {
            this.post({ type: 'error', message: result.message });
          }
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : String(err);
          this.post({ type: 'error', message });
        }
        break;
      }

      case 'abortRevert': {
        const repo = this.repos.find((r) => r.id === msg.repoId);
        if (!repo) {
          return;
        }
        try {
          await abortRevert(repo.root);
          await this.loadRepoData(msg.repoId, this.lastFilter);
          void vscode.window.showInformationMessage('GitRabby: Revert aborted.');
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : String(err);
          this.post({ type: 'error', message });
        }
        break;
      }

      case 'inspectDrop': {
        const repo = this.repos.find((r) => r.id === msg.repoId);
        if (!repo) {
          return;
        }
        try {
          const inspection = await inspectDropSelection(repo.root, msg.selectedOids);
          this.post({ type: 'dropInspected', repoId: msg.repoId, inspection });
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : String(err);
          this.post({ type: 'error', message });
        }
        break;
      }

      case 'executeDrop': {
        const repo = this.repos.find((r) => r.id === msg.repoId);
        if (!repo) {
          return;
        }
        try {
          const result = await dropCommits(repo.root, msg.selectedOids, {
            autostash: msg.autostash,
          });
          this.post({ type: 'dropResult', repoId: msg.repoId, result });
          await this.loadRepoData(msg.repoId, this.lastFilter);
          if (result.status === 'ok') {
            void vscode.window.showInformationMessage(`GitRabby: ${result.message}`);
          } else if (result.status === 'conflict') {
            void vscode.window.showWarningMessage(`GitRabby: ${result.message}`);
          }
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : String(err);
          this.post({ type: 'error', message });
        }
        break;
      }

      case 'copyToClipboard':
        await vscode.env.clipboard.writeText(msg.text);
        break;
    }
  }

  private followDiff(): void {
    setFileStepper((direction) => this.post({ type: 'stepFile', direction }));
  }

  public dispose(): void {
    controllers.delete(this);
    setFileStepper(null);
    this.watcher?.dispose();
    this.watcher = null;
    while (this.disposables.length > 0) {
      this.disposables.pop()?.dispose();
    }
    this.webview = null;
  }
}

export class GitLogViewProvider implements vscode.WebviewViewProvider {
  private controller: GitLogController | null = null;

  public resolveWebviewView(webviewView: vscode.WebviewView): void {
    this.controller?.dispose();
    this.controller = new GitLogController();
    this.controller.kind = 'view';
    this.controller.attachWebview(webviewView.webview);
    this.controller.setVisible(webviewView.visible);

    webviewView.onDidChangeVisibility(() => {
      this.controller?.setVisible(webviewView.visible);
    });

    webviewView.onDidDispose(() => {
      this.controller?.dispose();
      this.controller = null;
    });
  }

  public async refresh(): Promise<void> {
    if (this.controller) {
      await this.controller.refresh();
    }
  }
}
