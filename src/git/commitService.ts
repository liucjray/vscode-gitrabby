import { runGit, runGitText } from './gitRunner';
import { sanitizeControlChars } from './logParser';
import { runWriteGit } from './writeService';

export type LocalStatus = 'A' | 'M' | 'D' | 'R' | 'U' | '?';

export interface LocalFile {
  path: string;
  oldPath: string | null;
  status: LocalStatus;
}

export interface CommitStatus {
  files: LocalFile[];
  branch: string;
  lastMessage: string;
  lastCommitPushed: boolean;
  merging: boolean;
}

/** Paths come from git itself, so they must never be read as glob patterns. */
const LITERAL = { GIT_LITERAL_PATHSPECS: '1' };
const CONFLICT_CODES = new Set(['DD', 'AU', 'UD', 'UA', 'DU', 'AA', 'UU']);

export function parseStatus(raw: string): LocalFile[] {
  const parts = raw.split('\0');
  const files: LocalFile[] = [];
  for (let i = 0; i < parts.length; i += 1) {
    const entry = parts[i];
    if (entry.length < 4) {
      continue;
    }
    const code = entry.slice(0, 2);
    const filePath = entry.slice(3);
    let oldPath: string | null = null;
    if (code.includes('R') || code.includes('C')) {
      i += 1;
      oldPath = code.includes('R') ? (parts[i] ?? null) : null;
    }
    let status: LocalStatus = 'M';
    if (code === '??') {
      status = '?';
    } else if (CONFLICT_CODES.has(code)) {
      status = 'U';
    } else if (code.includes('D')) {
      if (code === 'AD') {
        continue; // Added to the index then removed: nothing left to commit.
      }
      status = 'D';
    } else if (oldPath) {
      status = 'R';
    } else if (code.includes('A') || code.includes('C')) {
      status = 'A';
    }
    files.push({ path: filePath, oldPath, status });
  }
  return files;
}

async function succeeds(repoRoot: string, args: string[]): Promise<boolean> {
  try {
    await runGit(repoRoot, args);
    return true;
  } catch {
    return false;
  }
}

export async function loadCommitStatus(repoRoot: string): Promise<CommitStatus> {
  const [raw, branch, lastMessage, remoteBranches, merging] = await Promise.all([
    runGitText(repoRoot, ['status', '--porcelain=v1', '-z', '--untracked-files=all']),
    runGitText(repoRoot, ['symbolic-ref', '--short', 'HEAD']).catch(() => ''),
    runGitText(repoRoot, ['log', '-n', '1', '--format=%B']).catch(() => ''),
    runGitText(repoRoot, ['branch', '-r', '--contains', 'HEAD']).catch(() => ''),
    succeeds(repoRoot, ['rev-parse', '-q', '--verify', 'MERGE_HEAD']),
  ]);
  return {
    files: parseStatus(raw),
    branch: sanitizeControlChars(branch.trim()) || 'HEAD (detached)',
    lastMessage: lastMessage.trimEnd(),
    lastCommitPushed: remoteBranches.trim().length > 0,
    merging,
  };
}

/** Matches requested paths against the current status so stale rows are rejected. */
async function selectFiles(repoRoot: string, paths: readonly string[]) {
  const { files, merging } = await loadCommitStatus(repoRoot);
  const wanted = new Set(paths);
  const selected = files.filter((f) => wanted.has(f.path));
  if (selected.length !== wanted.size) {
    throw new Error('The file list is out of date. Refresh and try again.');
  }
  return { files, selected, merging };
}

export async function commitFiles(
  repoRoot: string,
  paths: readonly string[],
  message: string,
  amend: boolean,
): Promise<void> {
  if (!message.trim()) {
    throw new Error('Commit message cannot be empty.');
  }
  const { files, selected, merging } = await selectFiles(repoRoot, paths);
  if (selected.length === 0 && !amend && !merging) {
    throw new Error('Select at least one file to commit.');
  }
  if (files.some((f) => f.status === 'U')) {
    throw new Error('Resolve all conflicts before committing.');
  }
  // Git cannot commit a subset of files while a merge is in progress.
  if (merging && files.some((f) => f.status !== '?' && !selected.includes(f))) {
    throw new Error('A merge is in progress: select every changed file to commit it.');
  }

  const untracked = selected.filter((f) => f.status === '?').map((f) => f.path);
  if (untracked.length) {
    await runWriteGit(repoRoot, ['add', '--', ...untracked], LITERAL);
  }

  const args = ['commit', '--cleanup=whitespace', '-m', message];
  if (amend) {
    args.push('--amend');
  }
  if (merging) {
    const tracked = selected.flatMap((f) => (f.status === 'D' ? [] : [f.path]));
    if (tracked.length) {
      await runWriteGit(repoRoot, ['add', '--', ...tracked], LITERAL);
    }
  } else {
    const specs = selected.flatMap((f) => (f.oldPath ? [f.oldPath, f.path] : [f.path]));
    args.push('--only', '--', ...specs);
  }

  try {
    await runWriteGit(repoRoot, args, LITERAL);
  } catch (err: unknown) {
    // Leave unversioned files unversioned when the commit is refused (e.g. by a hook).
    if (untracked.length) {
      await runWriteGit(repoRoot, ['rm', '--cached', '-q', '--', ...untracked], LITERAL);
    }
    throw err;
  }
}

/**
 * Restores tracked files to HEAD. Files that do not exist in HEAD (added, or the
 * new name of a rename) are only unstaged: rollback never deletes new content.
 */
export async function rollbackFiles(repoRoot: string, paths: readonly string[]): Promise<void> {
  const { selected } = await selectFiles(repoRoot, paths);
  if (selected.some((f) => f.status === 'U')) {
    throw new Error('Conflicted files cannot be rolled back here.');
  }
  const unstage = selected.filter((f) => f.status === 'A' || f.status === 'R').map((f) => f.path);
  const restore = selected.flatMap((f) => {
    if (f.status === 'R') {
      return f.oldPath ? [f.oldPath] : [];
    }
    return f.status === 'M' || f.status === 'D' ? [f.path] : [];
  });
  if (unstage.length) {
    await runWriteGit(repoRoot, ['rm', '--cached', '-q', '-f', '--', ...unstage], LITERAL);
  }
  if (restore.length) {
    await runWriteGit(
      repoRoot,
      ['restore', '--source=HEAD', '--staged', '--worktree', '--', ...restore],
      LITERAL,
    );
  }
}

/** Pushes the current branch, setting an upstream on first push. Never forces. */
export async function pushCurrentBranch(repoRoot: string): Promise<void> {
  const branch = (await runGitText(repoRoot, ['symbolic-ref', '--short', 'HEAD']).catch(() => '')).trim();
  if (!branch) {
    throw new Error('Cannot push a detached HEAD.');
  }
  if (await succeeds(repoRoot, ['rev-parse', '--abbrev-ref', '@{upstream}'])) {
    await runWriteGit(repoRoot, ['push']);
    return;
  }
  const remotes = (await runGitText(repoRoot, ['remote'])).split(/\r?\n/).filter(Boolean);
  const remote = remotes.includes('origin') ? 'origin' : remotes.length === 1 ? remotes[0] : null;
  if (!remote) {
    throw new Error('No remote to push to. Set an upstream for this branch first.');
  }
  await runWriteGit(repoRoot, ['push', '--set-upstream', remote, branch]);
}
