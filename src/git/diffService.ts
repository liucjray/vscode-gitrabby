import { GitError, runGit, runGitText } from './gitRunner';
import { sanitizeControlChars } from './logParser';
import { BlobContent, ChangeStatus, CommitDetails, FileChange } from './types';

export const BLOB_SIZE_LIMIT = 1024 * 1024; // 1 MiB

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
