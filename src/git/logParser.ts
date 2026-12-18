import { runGit, runGitText } from './gitRunner';
import { AuthorInfo, BranchRef, Commit, CurrentUserInfo, LogFilter, RefBadge, RefsSnapshot } from './types';

export const DEFAULT_HISTORY_LIMIT = 1000;

export function sanitizeControlChars(value: string): string {
  let out = '';
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code < 32 || code === 127) {
      out += `\\x${code.toString(16).padStart(2, '0')}`;
    } else {
      out += value[i];
    }
  }
  return out;
}

export function parseDecorations(rawRefs: string): RefBadge[] {
  if (!rawRefs.trim()) {
    return [];
  }

  const badges: RefBadge[] = [];
  const parts = rawRefs.split(', ');

  for (const rawPart of parts) {
    const part = rawPart.trim();
    if (!part) {
      continue;
    }

    if (part.startsWith('HEAD -> ')) {
      const target = part.slice('HEAD -> '.length).trim();
      const shortName = target.startsWith('refs/heads/')
        ? target.slice('refs/heads/'.length)
        : target;
      badges.push({
        name: shortName,
        fullName: target,
        kind: 'local',
        isHead: true,
      });
      continue;
    }

    if (part === 'HEAD') {
      badges.push({
        name: 'HEAD',
        fullName: 'HEAD',
        kind: 'head',
        isHead: true,
      });
      continue;
    }

    if (part.startsWith('tag: ')) {
      const target = part.slice('tag: '.length).trim();
      const shortName = target.startsWith('refs/tags/')
        ? target.slice('refs/tags/'.length)
        : target;
      badges.push({
        name: shortName,
        fullName: target,
        kind: 'tag',
      });
      continue;
    }

    if (part.startsWith('refs/heads/')) {
      badges.push({
        name: part.slice('refs/heads/'.length),
        fullName: part,
        kind: 'local',
      });
      continue;
    }

    if (part.startsWith('refs/remotes/')) {
      badges.push({
        name: part.slice('refs/remotes/'.length),
        fullName: part,
        kind: 'remote',
      });
      continue;
    }

    if (part.startsWith('refs/tags/')) {
      badges.push({
        name: part.slice('refs/tags/'.length),
        fullName: part,
        kind: 'tag',
      });
      continue;
    }

    badges.push({
      name: part,
      fullName: part,
      kind: 'local',
    });
  }

  return badges;
}

const LOG_FIELD_COUNT = 8;

export function parseLogOutput(
  raw: Buffer,
  limit = DEFAULT_HISTORY_LIMIT,
): { commits: Commit[]; limited: boolean } {
  if (raw.length === 0) {
    return { commits: [], limited: false };
  }

  const text = raw.toString('utf8');
  const trimmed = text.endsWith('\0') ? text.slice(0, -1) : text;
  if (!trimmed) {
    return { commits: [], limited: false };
  }

  const fields = trimmed.split('\0');
  const parsed: Commit[] = [];

  for (let offset = 0; offset + LOG_FIELD_COUNT - 1 < fields.length; offset += LOG_FIELD_COUNT) {
    const oid = fields[offset];
    const parentsRaw = fields[offset + 1];
    const refsRaw = fields[offset + 2];
    const author = fields[offset + 3];
    const authorEmail = fields[offset + 4];
    const date = fields[offset + 5];
    const timestampRaw = fields[offset + 6];
    const subject = fields[offset + 7];

    parsed.push({
      oid,
      shortOid: oid.slice(0, 7),
      parents: parentsRaw ? parentsRaw.split(' ').filter(Boolean) : [],
      refs: parseDecorations(refsRaw),
      author: sanitizeControlChars(author),
      authorEmail: sanitizeControlChars(authorEmail),
      date,
      timestamp: Number.parseInt(timestampRaw, 10) || 0,
      subject: sanitizeControlChars(subject),
    });
  }

  return {
    commits: parsed.slice(0, limit),
    limited: parsed.length > limit,
  };
}

export function filterCommitsInMemory(
  commits: Commit[],
  search?: string,
  options: { regex?: boolean; matchCase?: boolean } = {},
): Commit[] {
  const rawQuery = search?.trim();
  if (!rawQuery) {
    return commits;
  }

  if (options.regex) {
    let re: RegExp;
    try {
      re = new RegExp(rawQuery, options.matchCase ? '' : 'i');
    } catch {
      return [];
    }
    return commits.filter(
      (commit) =>
        re.test(commit.oid) ||
        re.test(commit.subject) ||
        re.test(commit.author) ||
        re.test(commit.authorEmail) ||
        commit.refs.some((ref) => re.test(ref.name)),
    );
  }

  const query = options.matchCase ? rawQuery : rawQuery.toLowerCase();
  const norm = (val: string): string => (options.matchCase ? val : val.toLowerCase());

  return commits.filter((commit) => {
    if (norm(commit.oid).startsWith(query)) {
      return true;
    }
    if (norm(commit.subject).includes(query)) {
      return true;
    }
    if (norm(commit.author).includes(query)) {
      return true;
    }
    if (norm(commit.authorEmail).includes(query)) {
      return true;
    }
    return commit.refs.some((ref) => norm(ref.name).includes(query));
  });
}

export async function loadCommits(
  repoRoot: string,
  filter: LogFilter = {},
): Promise<{ commits: Commit[]; limited: boolean }> {
  const limit = filter.limit && filter.limit > 0 ? filter.limit : DEFAULT_HISTORY_LIMIT;
  const args = [
    'log',
    '--date-order',
    `--max-count=${limit + 1}`,
    '--no-show-signature',
    '--no-notes',
    '--no-color',
    '--encoding=UTF-8',
    '--decorate=full',
    '--decorate-refs=HEAD',
    '--decorate-refs=refs/heads/*',
    '--decorate-refs=refs/remotes/*',
    '--decorate-refs=refs/tags/*',
    '-z',
    '--format=%H%x00%P%x00%D%x00%an%x00%ae%x00%as%x00%at%x00%s',
  ];

  if (filter.author && filter.author.trim()) {
    args.push(`--author=${filter.author.trim()}`, '--regexp-ignore-case', '--fixed-strings');
  }

  if (filter.since && filter.since.trim()) {
    args.push(`--since=${filter.since.trim()}`);
  }

  const selectedRefs = filter.refs?.map((r) => r.trim()).filter(Boolean) ?? [];
  if (selectedRefs.length > 0) {
    args.push(...selectedRefs, '--');
  } else if (filter.ref && filter.ref.trim()) {
    args.push(filter.ref.trim(), '--');
  } else {
    args.push('--branches', '--remotes', '--tags', '--ignore-missing', 'HEAD', '--');
  }

  const raw = await runGit(repoRoot, args);
  const { commits, limited } = parseLogOutput(raw, limit);
  const filtered = filterCommitsInMemory(commits, filter.search, {
    regex: filter.regex,
    matchCase: filter.matchCase,
  });
  return { commits: filtered, limited };
}

export async function loadRefs(repoRoot: string): Promise<RefsSnapshot> {
  let headRef: string | null = null;
  let headOid: string | null = null;
  let detached = false;

  try {
    headOid = (await runGitText(repoRoot, ['rev-parse', '--verify', 'HEAD'])).trim();
  } catch {
    headOid = null;
  }

  try {
    headRef = (await runGitText(repoRoot, ['symbolic-ref', '--quiet', 'HEAD'])).trim();
  } catch {
    detached = headOid !== null;
  }

  const rawRefs = await runGitText(repoRoot, [
    'for-each-ref',
    '--sort=-committerdate',
    '--format=%(refname)%00%(refname:short)%00%(objectname)%00%(HEAD)%00%(upstream:short)',
    'refs/heads',
    'refs/remotes',
    'refs/tags',
  ]);

  const refs: BranchRef[] = [];
  for (const line of rawRefs.split(/\r?\n/)) {
    if (!line) {
      continue;
    }
    const [fullName, name, oid, headMarker, upstream] = line.split('\0');
    if (!fullName || !oid) {
      continue;
    }
    // Skip symbolic remote HEAD pointers like refs/remotes/origin/HEAD
    if (fullName.startsWith('refs/remotes/') && fullName.endsWith('/HEAD')) {
      continue;
    }

    let kind: BranchRef['kind'] = 'local';
    if (fullName.startsWith('refs/remotes/')) {
      kind = 'remote';
    } else if (fullName.startsWith('refs/tags/')) {
      kind = 'tag';
    }

    refs.push({
      name,
      fullName,
      kind,
      oid,
      isCurrent: headMarker === '*',
      upstream: upstream || undefined,
    });
  }

  return {
    headRef,
    headOid,
    detached,
    refs,
  };
}

export function parseShortlogAuthors(raw: string): AuthorInfo[] {
  const authors: AuthorInfo[] = [];
  for (const line of raw.split(/\r?\n/)) {
    const match = line.match(/^\s*(\d+)\t(.+?)\s+<([^>]*)>\s*$/);
    if (!match) {
      continue;
    }
    const commits = Number.parseInt(match[1], 10);
    const name = sanitizeControlChars(match[2].trim());
    const email = sanitizeControlChars(match[3].trim());
    if (!name && !email) {
      continue;
    }
    authors.push({
      name: name || email,
      email,
      commits: Number.isFinite(commits) ? commits : 0,
    });
  }
  return authors;
}

async function readGitConfigValue(repoRoot: string, key: string): Promise<string | undefined> {
  try {
    const value = (await runGitText(repoRoot, ['config', '--get', key])).trim();
    return value ? sanitizeControlChars(value) : undefined;
  } catch {
    return undefined;
  }
}

export async function loadAuthors(
  repoRoot: string,
): Promise<{ authors: AuthorInfo[]; currentUser: CurrentUserInfo }> {
  const [rawShortlog, userName, userEmail] = await Promise.all([
    runGitText(repoRoot, ['shortlog', '-sne', '--all']).catch(() => ''),
    readGitConfigValue(repoRoot, 'user.name'),
    readGitConfigValue(repoRoot, 'user.email'),
  ]);

  return {
    authors: parseShortlogAuthors(rawShortlog),
    currentUser: {
      name: userName,
      email: userEmail,
    },
  };
}
