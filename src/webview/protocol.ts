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
      type: 'openDiff';
      repoId: string;
      commitOid: string;
      parentOid?: string;
      change: FileChange;
    }
  | { type: 'refresh'; repoId?: string; filter?: LogFilter };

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
  | { type: 'loading'; area: 'log' | 'details'; active: boolean }
  | { type: 'error'; message: string };
