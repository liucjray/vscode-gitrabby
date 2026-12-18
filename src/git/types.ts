export type RefKind = 'head' | 'local' | 'remote' | 'tag';

export interface RefBadge {
  name: string;
  fullName: string;
  kind: RefKind;
  isHead?: boolean;
}

export interface Commit {
  oid: string;
  shortOid: string;
  parents: string[];
  refs: RefBadge[];
  author: string;
  authorEmail: string;
  date: string;
  timestamp: number;
  subject: string;
}

export interface BranchRef {
  name: string;
  fullName: string;
  kind: RefKind;
  oid: string;
  isCurrent: boolean;
  upstream?: string;
}

export interface RefsSnapshot {
  headRef: string | null;
  headOid: string | null;
  detached: boolean;
  refs: BranchRef[];
}

export interface GraphLane {
  lane: number;
  color: number;
}

export interface GraphEdge {
  fromLane: number;
  toLane: number;
  color: number;
}

export interface GraphNode {
  lane: number;
  color: number;
  incoming: GraphLane[];
  outgoing: GraphEdge[];
  width: number;
}

export type ChangeStatus = 'A' | 'M' | 'D' | 'R' | 'C' | 'T' | 'U';

export interface FileChange {
  status: ChangeStatus;
  rawStatus: string;
  oldMode: string;
  newMode: string;
  oldOid: string;
  newOid: string;
  oldPath: string | null;
  newPath: string | null;
  displayPath: string;
  identical?: boolean;
}

export interface CommitDetails {
  oid: string;
  shortOid: string;
  parents: string[];
  author: string;
  authorEmail: string;
  date: string;
  subject: string;
  body: string;
}

export interface AuthorInfo {
  name: string;
  email: string;
  commits: number;
}

export interface CurrentUserInfo {
  name?: string;
  email?: string;
}

export interface LogFilter {
  search?: string;
  regex?: boolean;
  matchCase?: boolean;
  since?: string;
  ref?: string;
  refs?: string[];
  author?: string;
  limit?: number;
}

export interface LogResult {
  commits: Commit[];
  layout: GraphNode[];
  limited: boolean;
}

export interface RepoInfo {
  id: string;
  name: string;
  root: string;
}

export interface BlobContent {
  buffer: Buffer;
  size: number;
  isBinary: boolean;
  isTooLarge: boolean;
  isSubmodule: boolean;
}
