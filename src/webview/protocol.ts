import {
  AuthorInfo,
  CommitDetails,
  CurrentUserInfo,
  FileChange,
  LogFilter,
  LogResult,
  RefsSnapshot,
  RepoInfo,
} from '../git/types';
import {
  DropInspection,
  OperationState,
  ResetInspection,
  ResetMode,
  RevertInspection,
  SquashInspection,
  SquashResult,
} from '../git/writeService';

export type WebviewToHostMessage =
  | { type: 'ready' }
  | { type: 'selectRepo'; repoId: string }
  | { type: 'loadLog'; repoId: string; filter: LogFilter }
  | {
      type: 'selectCommit';
      repoId: string;
      oid: string;
      parents: string[];
      parentOid?: string;
    }
  | {
      type: 'selectCommits';
      repoId: string;
      commits: Array<{
        oid: string;
        parents: string[];
        shortOid?: string;
        subject?: string;
      }>;
    }
  | {
      type: 'openDiff';
      repoId: string;
      commitOid: string;
      parentOid?: string;
      change: FileChange;
    }
  | {
      type: 'openSourceFile';
      repoId: string;
      change: FileChange;
    }
  | { type: 'refresh'; repoId?: string; filter?: LogFilter }
  | { type: 'inspectReset'; repoId: string; targetOid: string }
  | { type: 'executeReset'; repoId: string; targetOid: string; mode: ResetMode }
  | { type: 'compareWithLocal'; repoId: string; oid: string }
  | { type: 'openLocalDiff'; repoId: string; commitOid: string; change: FileChange }
  | { type: 'createTag'; repoId: string; targetOid: string; name: string }
  | { type: 'checkoutRef'; repoId: string; fullName: string }
  | { type: 'renameBranch'; repoId: string; fullName: string }
  | { type: 'inspectSquash'; repoId: string; selectedOids: string[] }
  | {
      type: 'executeSquash';
      repoId: string;
      selectedOids: string[];
      message: string;
      autostash: boolean;
    }
  | { type: 'continueRebase'; repoId: string }
  | { type: 'abortRebase'; repoId: string }
  | { type: 'inspectRevert'; repoId: string; selectedOids: string[] }
  | {
      type: 'executeRevert';
      repoId: string;
      selectedOids: string[];
      noCommit: boolean;
      mainline?: number;
    }
  | { type: 'continueRevert'; repoId: string }
  | { type: 'abortRevert'; repoId: string }
  | { type: 'inspectDrop'; repoId: string; selectedOids: string[] }
  | { type: 'executeDrop'; repoId: string; selectedOids: string[]; autostash: boolean }
  | { type: 'copyToClipboard'; text: string };

export type HostToWebviewMessage =
  | { type: 'init'; repos: RepoInfo[]; activeRepoId: string | null }
  | { type: 'refsLoaded'; repoId: string; snapshot: RefsSnapshot }
  | { type: 'authorsLoaded'; repoId: string; authors: AuthorInfo[]; currentUser: CurrentUserInfo }
  | { type: 'logLoaded'; repoId: string; result: LogResult; filter: LogFilter }
  | {
      type: 'commitDetailsLoaded';
      repoId: string;
      details: CommitDetails;
      changes: FileChange[];
      activeParentOid?: string;
    }
  | {
      type: 'multiCommitDetailsLoaded';
      repoId: string;
      commits: Array<{ oid: string; shortOid: string; subject: string }>;
      baseOid: string;
      targetOid: string;
      changes: FileChange[];
    }
  | { type: 'loading'; area: 'log' | 'details'; active: boolean }
  | { type: 'error'; message: string }
  | { type: 'operationState'; repoId: string; state: OperationState }
  | { type: 'resetInspected'; repoId: string; inspection: ResetInspection }
  | { type: 'resetCompleted'; repoId: string; targetOid: string; mode: ResetMode }
  | { type: 'revealCommit'; oid: string; reload: boolean }
  | { type: 'branchRenamed'; repoId: string; oldFullName: string; newFullName: string }
  | { type: 'stepFile'; direction: 1 | -1 }
  | { type: 'localCompareLoaded'; repoId: string; oid: string; changes: FileChange[] }
  | { type: 'tagResult'; repoId: string; result: SquashResult }
  | { type: 'squashInspected'; repoId: string; inspection: SquashInspection }
  | { type: 'squashResult'; repoId: string; result: SquashResult }
  | { type: 'revertInspected'; repoId: string; inspection: RevertInspection }
  | { type: 'revertResult'; repoId: string; result: SquashResult }
  | { type: 'dropInspected'; repoId: string; inspection: DropInspection }
  | { type: 'dropResult'; repoId: string; result: SquashResult };
