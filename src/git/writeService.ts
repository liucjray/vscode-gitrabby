import { execFile } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { promisify } from 'node:util';
import { GitError, runGitText } from './gitRunner';

const execFileAsync = promisify(execFile);

export type ResetMode = 'soft' | 'mixed' | 'hard';

export interface ResetInspection {
  branchName: string;
  targetOid: string;
  shortOid: string;
  subject: string;
  hasLocalChanges: boolean;
}

export interface SquashCommitInfo {
  oid: string;
  shortOid: string;
  subject: string;
  message: string;
}

export interface SquashInspection {
  valid: boolean;
  error?: string;
  commits: SquashCommitInfo[];
  baseOid: string | null;
  isRoot: boolean;
  hasLocalChanges: boolean;
  hasPushedCommits: boolean;
  combinedMessage: string;
}

export interface SquashResult {
  status: 'ok' | 'conflict' | 'error';
  message: string;
}

export interface RebaseState {
  inProgress: boolean;
}

export interface RevertParentInfo {
  index: number;
  oid: string;
  shortOid: string;
  subject: string;
}

export interface RevertCommitInfo {
  oid: string;
  shortOid: string;
  subject: string;
  isMerge: boolean;
}

export interface RevertInspection {
  valid: boolean;
  error?: string;
  commits: RevertCommitInfo[];
  isMerge: boolean;
  parents: RevertParentInfo[];
  hasLocalChanges: boolean;
}

export interface OperationState {
  rebaseInProgress: boolean;
  revertInProgress: boolean;
}

export interface DropCommitInfo {
  oid: string;
  shortOid: string;
  subject: string;
}

export interface DropInspection {
  valid: boolean;
  error?: string;
  commits: DropCommitInfo[];
  baseOid: string | null;
  isRoot: boolean;
  hasLocalChanges: boolean;
  hasPushedCommits: boolean;
}

export async function runWriteGit(
  cwd: string,
  args: string[],
  extraEnv: NodeJS.ProcessEnv = {},
): Promise<string> {
  try {
    const { stdout } = await execFileAsync('git', ['--no-pager', '-C', cwd, ...args], {
      env: {
        ...process.env,
        GIT_TERMINAL_PROMPT: '0',
        ...extraEnv,
      },
      encoding: 'utf8',
      maxBuffer: 32 * 1024 * 1024,
      timeout: 60_000,
      windowsHide: true,
    });
    return stdout;
  } catch (err: unknown) {
    const error = err as {
      code?: number | string;
      stderr?: Buffer | string;
      stdout?: Buffer | string;
      message?: string;
    };
    const stderrText = (
      Buffer.isBuffer(error.stderr) ? error.stderr.toString('utf8') : (error.stderr ?? '')
    ).trim();
    const stdoutText = (
      Buffer.isBuffer(error.stdout) ? error.stdout.toString('utf8') : (error.stdout ?? '')
    ).trim();
    throw new GitError(
      stderrText || stdoutText || error.message || 'Git write command failed.',
      error.code,
      stderrText,
    );
  }
}

async function hasWorkingTreeChanges(repoRoot: string): Promise<boolean> {
  const statusOut = await runGitText(repoRoot, ['status', '--porcelain']);
  return statusOut.trim().length > 0;
}

async function isAncestor(repoRoot: string, ancestorOid: string, descendantRef: string): Promise<boolean> {
  try {
    await runGitText(repoRoot, ['merge-base', '--is-ancestor', ancestorOid, descendantRef]);
    return true;
  } catch {
    return false;
  }
}

export async function inspectResetTarget(
  repoRoot: string,
  targetOid: string,
): Promise<ResetInspection> {
  const [branchRaw, infoRaw, hasLocalChanges] = await Promise.all([
    runGitText(repoRoot, ['symbolic-ref', '--short', 'HEAD']).catch(() => ''),
    runGitText(repoRoot, ['log', '-n', '1', '--format=%H%x00%h%x00%s', targetOid]),
    hasWorkingTreeChanges(repoRoot),
  ]);

  const branchName = branchRaw.trim() || 'HEAD (detached)';
  const parts = infoRaw.replace(/\r?\n$/, '').split('\0');
  return {
    branchName,
    targetOid: parts[0] || targetOid,
    shortOid: parts[1] || targetOid.slice(0, 7),
    subject: parts[2] || '',
    hasLocalChanges,
  };
}

export async function resetBranch(
  repoRoot: string,
  targetOid: string,
  mode: ResetMode,
): Promise<void> {
  await runWriteGit(repoRoot, ['reset', `--${mode}`, targetOid]);
}

/** Creates a lightweight tag on the given commit. Existing tags are never overwritten. */
export async function createTag(repoRoot: string, name: string, targetOid: string): Promise<void> {
  const invalid = () => new GitError(`'${name}' is not a valid tag name.`);
  if (!name || name.startsWith('-')) {
    throw invalid();
  }
  try {
    await runGitText(repoRoot, ['check-ref-format', `refs/tags/${name}`]);
  } catch {
    throw invalid();
  }
  await runWriteGit(repoRoot, ['tag', '--no-sign', name, targetOid]);
}

/**
 * Checks out a ref from the branch tree: a local branch, a remote branch (reusing or
 * creating the local tracking branch) or a tag (detached HEAD).
 */
export async function checkoutRef(repoRoot: string, fullName: string): Promise<string> {
  const local = /^refs\/heads\/(.+)$/.exec(fullName);
  const remote = /^refs\/remotes\/([^/]+)\/(.+)$/.exec(fullName);
  const tag = /^refs\/tags\/(.+)$/.exec(fullName);
  if (local && !local[1].startsWith('-')) {
    await runWriteGit(repoRoot, ['switch', local[1]]);
    return local[1];
  }
  if (remote && !remote[2].startsWith('-') && !remote[1].startsWith('-')) {
    const [, remoteName, branch] = remote;
    let exists = true;
    try {
      await runGitText(repoRoot, ['show-ref', '--verify', '--quiet', `refs/heads/${branch}`]);
    } catch {
      exists = false;
    }
    if (exists) {
      await runWriteGit(repoRoot, ['switch', branch]);
    } else {
      await runWriteGit(repoRoot, ['switch', '--track', `${remoteName}/${branch}`]);
    }
    return branch;
  }
  if (tag) {
    await runWriteGit(repoRoot, ['switch', '--detach', fullName]);
    return tag[1];
  }
  throw new GitError(`Cannot check out '${fullName}'.`);
}

/** Returns an error message when `name` cannot be a branch name, otherwise null. */
export async function validateBranchName(repoRoot: string, name: string): Promise<string | null> {
  if (!name || name.startsWith('-')) {
    return `'${name}' is not a valid branch name.`;
  }
  try {
    await runGitText(repoRoot, ['check-ref-format', '--branch', name]);
  } catch {
    return `'${name}' is not a valid branch name.`;
  }
  return null;
}

/** Renames a local branch. An existing branch is never overwritten. */
export async function renameBranch(repoRoot: string, oldName: string, newName: string): Promise<void> {
  const invalid = await validateBranchName(repoRoot, newName);
  if (invalid || oldName.startsWith('-')) {
    throw new GitError(invalid ?? `'${oldName}' is not a valid branch name.`);
  }
  await runWriteGit(repoRoot, ['branch', '-m', oldName, newName]);
}

interface LinearRebaseRangeResult {
  valid: boolean;
  error?: string;
  orderedOids: string[];
  rangeCommits: string[];
  baseOid: string | null;
  isRoot: boolean;
  hasLocalChanges: boolean;
  hasPushedCommits: boolean;
}

async function inspectLinearRebaseRange(
  repoRoot: string,
  selectedOids: string[],
  minCount: number,
  actionVerb: string,
): Promise<LinearRebaseRangeResult> {
  const uniqueOids = Array.from(new Set(selectedOids.filter(Boolean)));
  const fail = (error: string): LinearRebaseRangeResult => ({
    valid: false,
    error,
    orderedOids: [],
    rangeCommits: [],
    baseOid: null,
    isRoot: false,
    hasLocalChanges: false,
    hasPushedCommits: false,
  });

  if (uniqueOids.length < minCount) {
    return fail(`Select at least ${minCount} commit${minCount === 1 ? '' : 's'} to ${actionVerb}.`);
  }

  for (const oid of uniqueOids) {
    if (!(await isAncestor(repoRoot, oid, 'HEAD'))) {
      return fail(
        `Commit ${oid.slice(0, 7)} is not an ancestor of HEAD. Only commits on the current branch can be ${actionVerb === 'drop' ? 'dropped' : 'squashed'}.`,
      );
    }
  }

  const counts = await Promise.all(
    uniqueOids.map(async (oid) => {
      const countText = await runGitText(repoRoot, ['rev-list', '--count', `${oid}..HEAD`]);
      return { oid, count: Number.parseInt(countText.trim(), 10) || 0 };
    }),
  );
  counts.sort((a, b) => b.count - a.count);
  const oldestOid = counts[0].oid;

  const parentsLine = (await runGitText(repoRoot, ['rev-list', '--parents', '-n', '1', oldestOid])).trim();
  const oldestParents = parentsLine.split(/\s+/).slice(1);
  if (oldestParents.length > 1) {
    return fail(`Cannot ${actionVerb}: the oldest selected commit is a merge commit.`);
  }

  const isRoot = oldestParents.length === 0;
  const baseOid = isRoot ? null : oldestParents[0];
  const rangeSpec = isRoot ? 'HEAD' : `${baseOid}..HEAD`;

  const rangeOut = await runGitText(repoRoot, ['rev-list', '--reverse', '--parents', rangeSpec]);
  const rangeCommits: string[] = [];
  for (const line of rangeOut.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) {
      continue;
    }
    const parts = trimmed.split(/\s+/);
    const oid = parts[0];
    const parents = parts.slice(1);
    if (parents.length > 1) {
      return fail(
        `Cannot ${actionVerb}: commit ${oid.slice(0, 7)} in the rebase range is a merge commit.`,
      );
    }
    rangeCommits.push(oid);
  }

  const selectedSet = new Set(uniqueOids);
  const orderedOids = rangeCommits.filter((oid) => selectedSet.has(oid));
  if (orderedOids.length !== uniqueOids.length) {
    return fail('One or more selected commits could not be ordered linearly from HEAD.');
  }

  const [hasLocalChanges, hasPushedCommits] = await Promise.all([
    hasWorkingTreeChanges(repoRoot),
    checkHasPushedCommits(repoRoot, orderedOids),
  ]);

  return {
    valid: true,
    orderedOids,
    rangeCommits,
    baseOid,
    isRoot,
    hasLocalChanges,
    hasPushedCommits,
  };
}

export async function inspectSquashSelection(
  repoRoot: string,
  selectedOids: string[],
): Promise<SquashInspection> {
  const range = await inspectLinearRebaseRange(repoRoot, selectedOids, 2, 'squash');
  if (!range.valid) {
    return {
      valid: false,
      error: range.error,
      commits: [],
      baseOid: null,
      isRoot: false,
      hasLocalChanges: false,
      hasPushedCommits: false,
      combinedMessage: '',
    };
  }

  const commits = await Promise.all(
    range.orderedOids.map(async (oid): Promise<SquashCommitInfo> => {
      const raw = await runGitText(repoRoot, [
        'log',
        '-n',
        '1',
        '--format=%h%x00%s%x00%B',
        oid,
      ]);
      const [shortOid, subject, ...rest] = raw.split('\0');
      const message = rest.join('\0').trim();
      return {
        oid,
        shortOid: shortOid || oid.slice(0, 7),
        subject: subject || '',
        message,
      };
    }),
  );

  const combinedMessage = commits
    .map((c) => c.message)
    .filter(Boolean)
    .join('\n\n');

  return {
    valid: true,
    commits,
    baseOid: range.baseOid,
    isRoot: range.isRoot,
    hasLocalChanges: range.hasLocalChanges,
    hasPushedCommits: range.hasPushedCommits,
    combinedMessage,
  };
}

export async function inspectDropSelection(
  repoRoot: string,
  selectedOids: string[],
): Promise<DropInspection> {
  const range = await inspectLinearRebaseRange(repoRoot, selectedOids, 1, 'drop');
  if (!range.valid) {
    return {
      valid: false,
      error: range.error?.replace('squashped', 'squashed').replace('droppped', 'dropped'),
      commits: [],
      baseOid: null,
      isRoot: false,
      hasLocalChanges: false,
      hasPushedCommits: false,
    };
  }

  if (range.isRoot && range.orderedOids.length >= range.rangeCommits.length) {
    return {
      valid: false,
      error: 'Cannot drop all commits on the current branch.',
      commits: [],
      baseOid: null,
      isRoot: true,
      hasLocalChanges: range.hasLocalChanges,
      hasPushedCommits: range.hasPushedCommits,
    };
  }

  const commits = await Promise.all(
    range.orderedOids.map(async (oid): Promise<DropCommitInfo> => {
      const raw = await runGitText(repoRoot, ['log', '-n', '1', '--format=%h%x00%s', oid]);
      const [shortOid, subject] = raw.replace(/\r?\n$/, '').split('\0');
      return {
        oid,
        shortOid: shortOid || oid.slice(0, 7),
        subject: subject || '',
      };
    }),
  );

  return {
    valid: true,
    commits,
    baseOid: range.baseOid,
    isRoot: range.isRoot,
    hasLocalChanges: range.hasLocalChanges,
    hasPushedCommits: range.hasPushedCommits,
  };
}

async function checkHasPushedCommits(repoRoot: string, oids: string[]): Promise<boolean> {
  try {
    await runGitText(repoRoot, ['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{u}']);
  } catch {
    return false;
  }

  const unpushedRaw = await runGitText(repoRoot, ['rev-list', '@{u}..HEAD']);
  const unpushed = new Set(
    unpushedRaw
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean),
  );
  return oids.some((oid) => !unpushed.has(oid));
}

export async function getRebaseState(repoRoot: string): Promise<RebaseState> {
  const [mergeRel, applyRel] = await Promise.all([
    runGitText(repoRoot, ['rev-parse', '--git-path', 'rebase-merge']),
    runGitText(repoRoot, ['rev-parse', '--git-path', 'rebase-apply']),
  ]);

  const resolveGitPath = (p: string): string => {
    const trimmed = p.trim();
    return path.isAbsolute(trimmed) ? trimmed : path.resolve(repoRoot, trimmed);
  };

  const inProgress =
    fs.existsSync(resolveGitPath(mergeRel)) || fs.existsSync(resolveGitPath(applyRel));
  return { inProgress };
}

export async function squashCommits(
  repoRoot: string,
  selectedOids: string[],
  message: string,
  options: { autostash?: boolean } = {},
): Promise<SquashResult> {
  const inspection = await inspectSquashSelection(repoRoot, selectedOids);
  if (!inspection.valid) {
    return {
      status: 'error',
      message: inspection.error || 'Invalid squash selection.',
    };
  }

  const orderedOids = inspection.commits.map((c) => c.oid);
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gitrabby-squash-'));
  const configPath = path.join(tmpDir, 'config.json');
  const messagePath = path.join(tmpDir, 'message.txt');
  const seqEditorPath = path.join(tmpDir, 'seq-editor.js');
  const msgEditorPath = path.join(tmpDir, 'msg-editor.js');

  try {
    fs.writeFileSync(configPath, JSON.stringify({ selectedOids: orderedOids }), 'utf8');
    const normalizedMessage = message.trimEnd() + '\n';
    fs.writeFileSync(messagePath, normalizedMessage, 'utf8');

    const seqEditorScript = `
const fs = require('node:fs');
const todoFile = process.argv[2];
const { selectedOids } = JSON.parse(fs.readFileSync(${JSON.stringify(configPath)}, 'utf8'));
const content = fs.readFileSync(todoFile, 'utf8');
const lines = content.split(/\\r?\\n/);
const selectedLines = new Map();

function matchSelected(oid) {
  return selectedOids.find((s) => s.startsWith(oid) || oid.startsWith(s)) || null;
}

for (const line of lines) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith('#')) {
    continue;
  }
  const match = trimmed.match(/^(?:pick|p|reword|r|edit|e|squash|s|fixup|f)\\s+([0-9a-fA-F]+)(.*)$/);
  if (!match) {
    continue;
  }
  const oid = match[1];
  const rest = match[2] || '';
  const full = matchSelected(oid);
  if (full) {
    selectedLines.set(full, { oid, rest });
  }
}

const oldest = selectedOids[0];
let inserted = false;

// Reconstruct in original order by scanning original lines again
const finalLines = [];
for (const line of lines) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith('#')) {
    continue;
  }
  const match = trimmed.match(/^(?:pick|p|reword|r|edit|e|squash|s|fixup|f)\\s+([0-9a-fA-F]+)(.*)$/);
  if (!match) {
    finalLines.push(line);
    continue;
  }
  const full = matchSelected(match[1]);
  if (!full) {
    finalLines.push(line);
  } else if (full === oldest && !inserted) {
    inserted = true;
    const first = selectedLines.get(oldest);
    finalLines.push('pick ' + first.oid + first.rest);
    for (let i = 1; i < selectedOids.length; i += 1) {
      const next = selectedLines.get(selectedOids[i]);
      if (next) {
        finalLines.push('squash ' + next.oid + next.rest);
      }
    }
  }
}

fs.writeFileSync(todoFile, finalLines.join('\\n') + '\\n', 'utf8');
`;

    const msgEditorScript = `
const fs = require('node:fs');
const targetFile = process.argv[2];
const msg = fs.readFileSync(${JSON.stringify(messagePath)}, 'utf8');
fs.writeFileSync(targetFile, msg, 'utf8');
`;

    fs.writeFileSync(seqEditorPath, seqEditorScript, 'utf8');
    fs.writeFileSync(msgEditorPath, msgEditorScript, 'utf8');

    const rebaseArgs = ['rebase', '-i'];
    if (options.autostash) {
      rebaseArgs.push('--autostash');
    }
    if (inspection.isRoot || !inspection.baseOid) {
      rebaseArgs.push('--root');
    } else {
      rebaseArgs.push(inspection.baseOid);
    }

    await runWriteGit(repoRoot, rebaseArgs, {
      GIT_SEQUENCE_EDITOR: `node ${JSON.stringify(seqEditorPath)}`,
      GIT_EDITOR: `node ${JSON.stringify(msgEditorPath)}`,
    });

    return {
      status: 'ok',
      message: `Squashed ${orderedOids.length} commits successfully.`,
    };
  } catch (err: unknown) {
    const state = await getRebaseState(repoRoot).catch(() => ({ inProgress: false }));
    if (state.inProgress) {
      return {
        status: 'conflict',
        message:
          'Squash stopped due to merge conflicts. Resolve the conflicts and click Continue Rebase, or click Abort Rebase.',
      };
    }
    const msg = err instanceof Error ? err.message : String(err);
    return {
      status: 'error',
      message: msg,
    };
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

export async function abortRebase(repoRoot: string): Promise<void> {
  await runWriteGit(repoRoot, ['rebase', '--abort']);
}

export async function continueRebase(repoRoot: string): Promise<SquashResult> {
  try {
    await runWriteGit(repoRoot, ['rebase', '--continue'], {
      GIT_EDITOR: 'true',
    });
    return {
      status: 'ok',
      message: 'Rebase continued and completed successfully.',
    };
  } catch (err: unknown) {
    const state = await getRebaseState(repoRoot).catch(() => ({ inProgress: false }));
    if (state.inProgress) {
      return {
        status: 'conflict',
        message:
          'Rebase still has unresolved conflicts. Resolve all conflicted files and stage them before continuing.',
      };
    }
    const msg = err instanceof Error ? err.message : String(err);
    return {
      status: 'error',
      message: msg,
    };
  }
}

export async function getRevertState(repoRoot: string): Promise<RebaseState> {
  const revertHeadRel = await runGitText(repoRoot, ['rev-parse', '--git-path', 'REVERT_HEAD']);
  const trimmed = revertHeadRel.trim();
  const resolved = path.isAbsolute(trimmed) ? trimmed : path.resolve(repoRoot, trimmed);
  return { inProgress: fs.existsSync(resolved) };
}

export async function getOperationState(repoRoot: string): Promise<OperationState> {
  const [rebase, revert] = await Promise.all([
    getRebaseState(repoRoot),
    getRevertState(repoRoot),
  ]);
  return {
    rebaseInProgress: rebase.inProgress,
    revertInProgress: revert.inProgress,
  };
}

export async function inspectRevertSelection(
  repoRoot: string,
  selectedOids: string[],
): Promise<RevertInspection> {
  const uniqueOids = Array.from(new Set(selectedOids.filter(Boolean)));
  const emptyResult = (error: string): RevertInspection => ({
    valid: false,
    error,
    commits: [],
    isMerge: false,
    parents: [],
    hasLocalChanges: false,
  });

  if (uniqueOids.length < 1) {
    return emptyResult('Select at least 1 commit to revert.');
  }

  // Resolve selected commits in newest-to-oldest order (deterministic even within same second)
  let orderedOids: string[];
  if (uniqueOids.length === 1) {
    orderedOids = [uniqueOids[0]];
  } else {
    const pairs = new Map<string, boolean>();
    for (let i = 0; i < uniqueOids.length; i += 1) {
      for (let j = i + 1; j < uniqueOids.length; j += 1) {
        const a = uniqueOids[i];
        const b = uniqueOids[j];
        const [aIsAnc, bIsAnc] = await Promise.all([
          isAncestor(repoRoot, a, b),
          isAncestor(repoRoot, b, a),
        ]);
        pairs.set(`${a}:${b}`, aIsAnc);
        pairs.set(`${b}:${a}`, bIsAnc);
      }
    }
    orderedOids = [...uniqueOids].sort((a, b) => {
      if (pairs.get(`${a}:${b}`)) return 1; // a is older than b -> b first
      if (pairs.get(`${b}:${a}`)) return -1; // b is older than a -> a first
      return 0;
    });
  }

  if (orderedOids.length === 0) {
    return emptyResult('Could not resolve selected commit(s).');
  }

  const commitRows = await Promise.all(
    orderedOids.map(async (oid) => {
      const raw = await runGitText(repoRoot, ['log', '-n', '1', '--format=%H%x00%h%x00%P%x00%s', oid]);
      const [fullOid, shortOid, parentsRaw, subject] = raw.replace(/\r?\n$/, '').split('\0');
      const parents = (parentsRaw || '').split(/\s+/).filter(Boolean);
      return {
        oid: fullOid || oid,
        shortOid: shortOid || oid.slice(0, 7),
        parents,
        subject: subject || '',
        isMerge: parents.length > 1,
      };
    }),
  );

  if (commitRows.length > 1 && commitRows.some((c) => c.isMerge)) {
    return emptyResult(
      'Cannot revert multiple commits when a merge commit is included. Revert the merge commit individually.',
    );
  }

  const isMerge = commitRows.length === 1 && commitRows[0].isMerge;
  const [hasLocalChanges, parents] = await Promise.all([
    hasWorkingTreeChanges(repoRoot),
    isMerge
      ? Promise.all(
          commitRows[0].parents.map(async (pOid, idx): Promise<RevertParentInfo> => {
            const raw = await runGitText(repoRoot, ['log', '-n', '1', '--format=%h%x00%s', pOid]);
            const [shortOid, subject] = raw.replace(/\r?\n$/, '').split('\0');
            return {
              index: idx + 1,
              oid: pOid,
              shortOid: shortOid || pOid.slice(0, 7),
              subject: subject || '',
            };
          }),
        )
      : Promise.resolve([]),
  ]);

  return {
    valid: true,
    commits: commitRows.map((c) => ({
      oid: c.oid,
      shortOid: c.shortOid,
      subject: c.subject,
      isMerge: c.isMerge,
    })),
    isMerge,
    parents,
    hasLocalChanges,
  };
}

export async function revertCommits(
  repoRoot: string,
  selectedOids: string[],
  options: { noCommit?: boolean; mainline?: number } = {},
): Promise<SquashResult> {
  const inspection = await inspectRevertSelection(repoRoot, selectedOids);
  if (!inspection.valid) {
    return {
      status: 'error',
      message: inspection.error || 'Invalid revert selection.',
    };
  }

  const args = ['revert', options.noCommit ? '--no-commit' : '--no-edit'];
  if (inspection.isMerge) {
    args.push('-m', String(options.mainline ?? 1));
  }
  args.push(...inspection.commits.map((c) => c.oid));

  try {
    await runWriteGit(repoRoot, args, { GIT_EDITOR: 'true' });
    const count = inspection.commits.length;
    if (options.noCommit) {
      return {
        status: 'ok',
        message: `Staged revert changes for ${count} commit${count === 1 ? '' : 's'} (--no-commit).`,
      };
    }
    return {
      status: 'ok',
      message: `Reverted ${count} commit${count === 1 ? '' : 's'} successfully.`,
    };
  } catch (err: unknown) {
    const state = await getRevertState(repoRoot).catch(() => ({ inProgress: false }));
    if (state.inProgress) {
      return {
        status: 'conflict',
        message:
          'Revert stopped due to merge conflicts. Resolve the conflicts and click Continue Revert, or click Abort Revert.',
      };
    }
    const msg = err instanceof Error ? err.message : String(err);
    return {
      status: 'error',
      message: msg,
    };
  }
}

export async function abortRevert(repoRoot: string): Promise<void> {
  await runWriteGit(repoRoot, ['revert', '--abort']);
}

export async function continueRevert(repoRoot: string): Promise<SquashResult> {
  try {
    await runWriteGit(repoRoot, ['revert', '--continue'], {
      GIT_EDITOR: 'true',
    });
    return {
      status: 'ok',
      message: 'Revert continued and completed successfully.',
    };
  } catch (err: unknown) {
    const state = await getRevertState(repoRoot).catch(() => ({ inProgress: false }));
    if (state.inProgress) {
      return {
        status: 'conflict',
        message:
          'Revert still has unresolved conflicts. Resolve all conflicted files and stage them before continuing.',
      };
    }
    const msg = err instanceof Error ? err.message : String(err);
    return {
      status: 'error',
      message: msg,
    };
  }
}

export async function dropCommits(
  repoRoot: string,
  selectedOids: string[],
  options: { autostash?: boolean } = {},
): Promise<SquashResult> {
  const inspection = await inspectDropSelection(repoRoot, selectedOids);
  if (!inspection.valid) {
    return {
      status: 'error',
      message: inspection.error || 'Invalid drop selection.',
    };
  }

  const orderedOids = inspection.commits.map((c) => c.oid);
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gitrabby-drop-'));
  const configPath = path.join(tmpDir, 'config.json');
  const seqEditorPath = path.join(tmpDir, 'seq-editor.js');

  try {
    fs.writeFileSync(configPath, JSON.stringify({ selectedOids: orderedOids }), 'utf8');

    const seqEditorScript = `
const fs = require('node:fs');
const todoFile = process.argv[2];
const { selectedOids } = JSON.parse(fs.readFileSync(${JSON.stringify(configPath)}, 'utf8'));
const content = fs.readFileSync(todoFile, 'utf8');
const lines = content.split(/\\r?\\n/);

function isSelected(oid) {
  return selectedOids.some((s) => s.startsWith(oid) || oid.startsWith(s));
}

const finalLines = [];
for (const line of lines) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith('#')) {
    continue;
  }
  const match = trimmed.match(/^(?:pick|p|reword|r|edit|e|squash|s|fixup|f)\\s+([0-9a-fA-F]+)(.*)$/);
  if (!match) {
    finalLines.push(line);
    continue;
  }
  if (isSelected(match[1])) {
    finalLines.push('drop ' + match[1] + (match[2] || ''));
  } else {
    finalLines.push(line);
  }
}

fs.writeFileSync(todoFile, finalLines.join('\\n') + '\\n', 'utf8');
`;

    fs.writeFileSync(seqEditorPath, seqEditorScript, 'utf8');

    const rebaseArgs = ['rebase', '-i'];
    if (options.autostash) {
      rebaseArgs.push('--autostash');
    }
    if (inspection.isRoot || !inspection.baseOid) {
      rebaseArgs.push('--root');
    } else {
      rebaseArgs.push(inspection.baseOid);
    }

    await runWriteGit(repoRoot, rebaseArgs, {
      GIT_SEQUENCE_EDITOR: `node ${JSON.stringify(seqEditorPath)}`,
      GIT_EDITOR: 'true',
    });

    const count = orderedOids.length;
    return {
      status: 'ok',
      message: `Dropped ${count} commit${count === 1 ? '' : 's'} successfully.`,
    };
  } catch (err: unknown) {
    const state = await getRebaseState(repoRoot).catch(() => ({ inProgress: false }));
    if (state.inProgress) {
      return {
        status: 'conflict',
        message:
          'Drop stopped due to merge conflicts. Resolve the conflicts and click Continue Rebase, or click Abort Rebase.',
      };
    }
    const msg = err instanceof Error ? err.message : String(err);
    return {
      status: 'error',
      message: msg,
    };
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}
