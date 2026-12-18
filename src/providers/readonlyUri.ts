import * as path from 'node:path';

export const GIT_READONLY_SCHEME = 'gitrabby-readonly';

export interface ReadonlyUriTarget {
  repoRoot: string;
  relPath: string;
  absPath: string;
}

export function resolveReadonlyUriToWorkingTree(uri: {
  scheme: string;
  query: string;
  path: string;
}): ReadonlyUriTarget | null {
  if (uri.scheme !== GIT_READONLY_SCHEME) {
    return null;
  }
  const query = new URLSearchParams(uri.query);
  const repoRoot = query.get('repo') ?? '';
  const relPath = query.get('path') ?? uri.path.replace(/^\/+/, '');
  if (!repoRoot || !relPath) {
    return null;
  }
  const cleanRel = relPath.replace(/^\/+/, '');
  return {
    repoRoot,
    relPath: cleanRel,
    absPath: path.resolve(repoRoot, cleanRel),
  };
}

export function resolveChangeToWorkingTree(
  repoRoot: string,
  change: { newPath: string | null; oldPath: string | null; displayPath: string },
): ReadonlyUriTarget | null {
  const relPath = change.newPath || change.oldPath || change.displayPath;
  if (!repoRoot || !relPath) {
    return null;
  }
  const cleanRel = relPath.replace(/^\/+/, '');
  return {
    repoRoot,
    relPath: cleanRel,
    absPath: path.resolve(repoRoot, cleanRel),
  };
}
