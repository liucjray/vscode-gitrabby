import { GitError, runGit, runGitText } from './gitRunner';
import { sanitizeControlChars } from './logParser';
import { BlobContent, ChangeStatus, CommitDetails, FileChange } from './types';

export const BLOB_SIZE_LIMIT = 1024 * 1024; // 1 MiB
export const EMPTY_TREE_OID = '4b825dc642cb6eb9a060e54bf8d69288f1bee490';

const VALID_STATUSES = new Set<string>(['A', 'M', 'D', 'R', 'C', 'T', 'U']);

function normalizeStatus(rawStatus: string): ChangeStatus {
  const first = rawStatus.charAt(0);
  return (VALID_STATUSES.has(first) ? first : 'M') as ChangeStatus;
}

export function parseDiffTreeRaw(raw: Buffer): FileChange[] {
  if (raw.length === 0) {
    return [];
  }

  const parts = raw.toString('utf8').split('\0');
  if (parts.length > 0 && parts[parts.length - 1] === '') {
    parts.pop();
  }

  const changes: FileChange[] = [];
  let i = 0;

  while (i < parts.length) {
    const header = parts[i];
    i += 1;
    if (!header || !header.startsWith(':')) {
      continue;
    }

    const tokens = header.slice(1).split(' ');
    if (tokens.length < 5) {
      continue;
    }
    const [oldMode, newMode, oldOid, newOid, rawStatus] = tokens;
    const status = normalizeStatus(rawStatus);

    const firstPath = parts[i] ?? '';
    i += 1;

    let oldPath: string | null = status === 'A' ? null : firstPath;
    let newPath: string | null = status === 'D' ? null : firstPath;

    if (status === 'R' || status === 'C') {
      newPath = parts[i] ?? '';
      i += 1;
    }

    const displayPath = sanitizeControlChars(newPath ?? oldPath ?? '');

    changes.push({
      status,
      rawStatus,
      oldMode,
      newMode,
      oldOid,
      newOid,
      oldPath,
      newPath,
      displayPath,
    });
  }

  return changes;
}

export async function loadChanges(
  repoRoot: string,
  commitOid: string,
  parents: readonly string[],
  parentOid?: string,
): Promise<FileChange[]> {
  let baseParent = parentOid;
  if (baseParent === undefined && parents.length > 0) {
    baseParent = parents[0];
  }
  if (baseParent !== undefined && !parents.includes(baseParent)) {
    throw new GitError('The comparison base must be a parent of the selected commit.');
  }

  const comparison = baseParent ? [baseParent, commitOid] : ['--root', commitOid];
  const raw = await runGit(repoRoot, [
    'diff-tree',
    '-r',
    '--no-commit-id',
    '--raw',
    '-z',
    '--no-abbrev',
    '--no-ext-diff',
    '--no-textconv',
    '--ignore-submodules=none',
    '-M',
    '-l1000',
    ...comparison,
    '--',
  ]);

  return parseDiffTreeRaw(raw);
}

/**
 * Tracked files that differ between a commit and the working tree (staged and
 * unstaged). Untracked files are not included.
 */
export async function loadLocalChanges(repoRoot: string, commitOid: string): Promise<FileChange[]> {
  const raw = await runGit(repoRoot, [
    'diff',
    '--raw',
    '-z',
    '--no-abbrev',
    '--no-ext-diff',
    '--no-textconv',
    '--ignore-submodules=none',
    '-M',
    '-l1000',
    commitOid,
    '--',
  ]);

  return parseDiffTreeRaw(raw);
}

export interface MultiCommitDiffResult {
  baseOid: string;
  targetOid: string;
  changes: FileChange[];
}

export async function loadMultiCommitChanges(
  repoRoot: string,
  commits: ReadonlyArray<{ oid: string; parents: readonly string[] }>,
): Promise<MultiCommitDiffResult> {
  if (commits.length < 2) {
    throw new GitError('At least 2 commits are required for multi-commit diff.');
  }

  const oldest = commits[0];
  const newest = commits[commits.length - 1];
  const hasBaseParent = oldest.parents.length > 0;
  const baseOid = hasBaseParent ? oldest.parents[0] : EMPTY_TREE_OID;
  const targetOid = newest.oid;

  const [netChanges, touchedLists] = await Promise.all([
    hasBaseParent
      ? runGit(repoRoot, [
          'diff-tree',
          '-r',
          '--no-commit-id',
          '--raw',
          '-z',
          '--no-abbrev',
          '--no-ext-diff',
          '--no-textconv',
          '--ignore-submodules=none',
          '-M',
          '-l1000',
          baseOid,
          targetOid,
          '--',
        ]).then(parseDiffTreeRaw)
      : runGitText(repoRoot, ['ls-tree', '-r', '-z', '--full-tree', targetOid]).then((lsOut) => {
          const entries: FileChange[] = [];
          for (const entry of lsOut.split('\0')) {
            if (!entry) continue;
            const tabIdx = entry.indexOf('\t');
            if (tabIdx <= 0) continue;
            const meta = entry.slice(0, tabIdx).trim().split(/\s+/);
            const filePath = entry.slice(tabIdx + 1);
            if (meta.length >= 3 && filePath) {
              entries.push({
                status: 'A',
                rawStatus: 'A',
                oldMode: '000000',
                newMode: meta[0],
                oldOid: '0000000000000000000000000000000000000000',
                newOid: meta[2],
                oldPath: null,
                newPath: filePath,
                displayPath: sanitizeControlChars(filePath),
              });
            }
          }
          return entries;
        }),
    Promise.all(
      commits.map(async (c) => {
        const out = await runGit(repoRoot, [
          'diff-tree',
          '--no-commit-id',
          '--name-only',
          '-r',
          '-z',
          '--root',
          c.oid,
          '--',
        ]);
        return out
          .toString('utf8')
          .split('\0')
          .filter(Boolean);
      }),
    ),
  ]);

  const netPaths = new Set<string>();
  for (const ch of netChanges) {
    if (ch.newPath) netPaths.add(ch.newPath);
    if (ch.oldPath) netPaths.add(ch.oldPath);
  }

  const touchedSet = new Set<string>();
  for (const list of touchedLists) {
    for (const p of list) {
      if (!netPaths.has(p)) {
        touchedSet.add(p);
      }
    }
  }

  const identicalChanges: FileChange[] = await Promise.all(
    Array.from(touchedSet)
      .sort()
      .map(async (filePath): Promise<FileChange> => {
        let mode = '000000';
        let oid = '0000000000000000000000000000000000000000';
        if (hasBaseParent) {
          try {
            const lsOut = await runGitText(repoRoot, ['ls-tree', '-z', baseOid, '--', filePath]);
            const firstEntry = lsOut.split('\0')[0] ?? '';
            const tabIdx = firstEntry.indexOf('\t');
            if (tabIdx > 0) {
              const meta = firstEntry.slice(0, tabIdx).trim().split(/\s+/);
              if (meta.length >= 3) {
                mode = meta[0];
                oid = meta[2];
              }
            }
          } catch {
            // Fall back to empty mode/oid if path did not exist at baseOid
          }
        }

        return {
          status: 'M',
          rawStatus: 'M',
          oldMode: mode,
          newMode: mode,
          oldOid: oid,
          newOid: oid,
          oldPath: filePath,
          newPath: filePath,
          displayPath: sanitizeControlChars(filePath),
          identical: true,
        };
      }),
  );

  return {
    baseOid,
    targetOid,
    changes: [...netChanges, ...identicalChanges],
  };
}

export async function loadCommitDetails(
  repoRoot: string,
  commitOid: string,
): Promise<CommitDetails> {
  const raw = await runGitText(repoRoot, [
    'show',
    '-s',
    '--no-notes',
    '--no-color',
    '--encoding=UTF-8',
    '--format=%H%x00%P%x00%an%x00%ae%x00%ai%x00%s%x00%b',
    commitOid,
    '--',
  ]);

  const [oid = commitOid, parentsRaw = '', author = '', authorEmail = '', date = '', subject = '', body = ''] =
    raw.split('\0');

  return {
    oid: oid.trim(),
    shortOid: oid.trim().slice(0, 7),
    parents: parentsRaw.trim() ? parentsRaw.trim().split(' ').filter(Boolean) : [],
    author: sanitizeControlChars(author),
    authorEmail: sanitizeControlChars(authorEmail),
    date: date.trim(),
    subject: sanitizeControlChars(subject),
    body: body.trimEnd(),
  };
}

export async function isBinaryBlob(
  repoRoot: string,
  buffer: Buffer,
  filePath?: string,
  revision?: string,
): Promise<boolean> {
  let attr = 'unspecified';
  if (filePath && revision) {
    try {
      const attrRaw = await runGit(repoRoot, [
        'check-attr',
        `--source=${revision}`,
        '-z',
        'diff',
        '--',
        filePath,
      ]);
      const parts = attrRaw.toString('utf8').split('\0');
      if (parts.length >= 3) {
        attr = parts[2];
      }
    } catch {
      // Older Git versions lack --source; fall back to NUL-byte check.
    }
  }

  if (attr === 'unset') {
    return true;
  }
  if (attr === 'set') {
    return false;
  }

  const sample = buffer.subarray(0, 8000);
  return sample.includes(0);
}

export async function loadBlob(
  repoRoot: string,
  oid: string,
  mode: string,
  filePath?: string,
  revision?: string,
): Promise<BlobContent> {
  if (mode === '000000' || /^0+$/.test(oid)) {
    return {
      buffer: Buffer.alloc(0),
      size: 0,
      isBinary: false,
      isTooLarge: false,
      isSubmodule: false,
    };
  }

  if (mode === '160000') {
    const buffer = Buffer.from(`Subproject commit ${oid}\n`, 'utf8');
    return {
      buffer,
      size: buffer.length,
      isBinary: false,
      isTooLarge: false,
      isSubmodule: true,
    };
  }

  const sizeText = await runGitText(repoRoot, ['cat-file', '-s', oid]);
  const size = Number.parseInt(sizeText.trim(), 10) || 0;
  if (size > BLOB_SIZE_LIMIT) {
    return {
      buffer: Buffer.alloc(0),
      size,
      isBinary: false,
      isTooLarge: true,
      isSubmodule: false,
    };
  }

  const buffer = await runGit(repoRoot, ['cat-file', 'blob', oid]);
  const binary = await isBinaryBlob(repoRoot, buffer, filePath, revision);

  return {
    buffer,
    size,
    isBinary: binary,
    isTooLarge: false,
    isSubmodule: false,
  };
}
