import * as assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { after, describe, it } from 'node:test';
import {
  abortRebase,
  abortRevert,
  createTag,
  dropCommits,
  getOperationState,
  getRebaseState,
  getRevertState,
  inspectDropSelection,
  inspectResetTarget,
  inspectRevertSelection,
  inspectSquashSelection,
  resetBranch,
  revertCommits,
  squashCommits,
} from '../git/writeService';
import { loadLocalChanges } from '../git/diffService';

const tempDirs: string[] = [];

function createTempRepo(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gitrabby-write-test-'));
  tempDirs.push(dir);
  execFileSync('git', ['init', '-b', 'main'], { cwd: dir });
  execFileSync('git', ['config', 'user.name', 'Test User'], { cwd: dir });
  execFileSync('git', ['config', 'user.email', 'test@example.com'], { cwd: dir });
  return dir;
}

function git(cwd: string, args: string[]): string {
  return execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
}

function commitFile(cwd: string, filename: string, content: string, message: string): string {
  const fullPath = path.join(cwd, filename);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, content, 'utf8');
  git(cwd, ['add', filename]);
  git(cwd, ['commit', '-m', message]);
  return git(cwd, ['rev-parse', 'HEAD']);
}

after(() => {
  for (const dir of tempDirs) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('git writeService', () => {
  it('lists staged and unstaged differences between a commit and the working tree', async () => {
    const repo = createTempRepo();
    const c1 = commitFile(repo, 'a.txt', 'v1\n', 'Initial commit');
    commitFile(repo, 'b.txt', 'new\n', 'Add b');
    fs.writeFileSync(path.join(repo, 'a.txt'), 'local\n', 'utf8');
    fs.writeFileSync(path.join(repo, 'untracked.txt'), 'x\n', 'utf8');

    const changes = await loadLocalChanges(repo, c1);
    assert.deepEqual(
      changes.map((c) => [c.status, c.displayPath]),
      [['M', 'a.txt'], ['A', 'b.txt']],
    );
  });

  it('creates a lightweight tag on the chosen commit without overwriting or accepting bad names', async () => {
    const repo = createTempRepo();
    const c1 = commitFile(repo, 'app.txt', 'v1\n', 'Initial commit');
    const c2 = commitFile(repo, 'app.txt', 'v2\n', 'Second commit');

    await createTag(repo, 'v1.0.0', c1);
    assert.equal(git(repo, ['rev-parse', 'v1.0.0']), c1);
    assert.equal(git(repo, ['cat-file', '-t', 'v1.0.0']), 'commit');

    await assert.rejects(createTag(repo, 'v1.0.0', c2), /already exists/);
    assert.equal(git(repo, ['rev-parse', 'v1.0.0']), c1);

    for (const bad of ['', '-d', 'has space', 'a..b']) {
      await assert.rejects(createTag(repo, bad, c2), /not a valid tag name/);
    }
    assert.equal(git(repo, ['tag']), 'v1.0.0');
  });

  it('supports reset --soft, --mixed, and --hard with accurate HEAD, index, and working tree state', async () => {
    const repo = createTempRepo();
    const c1 = commitFile(repo, 'app.txt', 'v1\n', 'Initial commit');
    const c2 = commitFile(repo, 'app.txt', 'v2\n', 'Second commit');

    const inspection = await inspectResetTarget(repo, c1);
    assert.equal(inspection.branchName, 'main');
    assert.equal(inspection.targetOid, c1);
    assert.equal(inspection.subject, 'Initial commit');
    assert.equal(inspection.hasLocalChanges, false);

    // 1) reset --soft: HEAD moves to c1, app.txt stays v2 in working tree AND staged in index
    await resetBranch(repo, c1, 'soft');
    assert.equal(git(repo, ['rev-parse', 'HEAD']), c1);
    assert.equal(fs.readFileSync(path.join(repo, 'app.txt'), 'utf8'), 'v2\n');
    const softStaged = git(repo, ['diff', '--cached', '--name-only']);
    assert.equal(softStaged, 'app.txt');

    // Restore to c2 cleanly for next mode
    git(repo, ['reset', '--hard', c2]);

    // 2) reset --mixed: HEAD moves to c1, app.txt stays v2 in working tree, NOT staged
    await resetBranch(repo, c1, 'mixed');
    assert.equal(git(repo, ['rev-parse', 'HEAD']), c1);
    assert.equal(fs.readFileSync(path.join(repo, 'app.txt'), 'utf8'), 'v2\n');
    assert.equal(git(repo, ['diff', '--cached', '--name-only']), '');
    assert.equal(git(repo, ['diff', '--name-only']), 'app.txt');

    // Restore to c2 cleanly for next mode
    git(repo, ['reset', '--hard', c2]);

    // 3) reset --hard: HEAD moves to c1, index and working tree revert to v1
    await resetBranch(repo, c1, 'hard');
    assert.equal(git(repo, ['rev-parse', 'HEAD']), c1);
    assert.equal(fs.readFileSync(path.join(repo, 'app.txt'), 'utf8'), 'v1\n');
    assert.equal(git(repo, ['status', '--porcelain']), '');
  });

  it('squashes contiguous commits into one commit with custom message', async () => {
    const repo = createTempRepo();
    const base = commitFile(repo, 'base.txt', 'base\n', 'Base commit');
    const c1 = commitFile(repo, 'f1.txt', 'one\n', 'Feat 1');
    const c2 = commitFile(repo, 'f2.txt', 'two\n', 'Feat 2');
    const c3 = commitFile(repo, 'f3.txt', 'three\n', 'Feat 3');

    const res = await squashCommits(repo, [c3, c1, c2], 'Combined feature\n\nIncludes 1, 2, 3');
    assert.equal(res.status, 'ok');

    const logSubjects = git(repo, ['log', '--format=%s']).split('\n');
    assert.deepEqual(logSubjects, ['Combined feature', 'Base commit']);
    assert.equal(git(repo, ['rev-parse', 'HEAD~1']), base);
    assert.equal(fs.readFileSync(path.join(repo, 'f1.txt'), 'utf8'), 'one\n');
    assert.equal(fs.readFileSync(path.join(repo, 'f2.txt'), 'utf8'), 'two\n');
    assert.equal(fs.readFileSync(path.join(repo, 'f3.txt'), 'utf8'), 'three\n');
  });

  it('squashes non-contiguous commits while preserving unselected commits in between', async () => {
    const repo = createTempRepo();
    commitFile(repo, 'base.txt', 'base\n', 'Base');
    const c1 = commitFile(repo, 'a.txt', 'a\n', 'Commit A');
    commitFile(repo, 'b.txt', 'b\n', 'Commit B (keep)');
    const c3 = commitFile(repo, 'c.txt', 'c\n', 'Commit C');

    const res = await squashCommits(repo, [c1, c3], 'Squashed A+C');
    assert.equal(res.status, 'ok');

    const logSubjects = git(repo, ['log', '--format=%s']).split('\n');
    assert.deepEqual(logSubjects, ['Commit B (keep)', 'Squashed A+C', 'Base']);
    assert.equal(fs.readFileSync(path.join(repo, 'a.txt'), 'utf8'), 'a\n');
    assert.equal(fs.readFileSync(path.join(repo, 'b.txt'), 'utf8'), 'b\n');
    assert.equal(fs.readFileSync(path.join(repo, 'c.txt'), 'utf8'), 'c\n');
  });

  it('squashes starting from the root commit using --root', async () => {
    const repo = createTempRepo();
    const r1 = commitFile(repo, 'r1.txt', '1\n', 'Root 1');
    const r2 = commitFile(repo, 'r2.txt', '2\n', 'Root 2');

    const inspection = await inspectSquashSelection(repo, [r1, r2]);
    assert.equal(inspection.valid, true);
    assert.equal(inspection.isRoot, true);

    const res = await squashCommits(repo, [r1, r2], 'Single root commit');
    assert.equal(res.status, 'ok');

    const count = git(repo, ['rev-list', '--count', 'HEAD']);
    assert.equal(count, '1');
    assert.equal(git(repo, ['log', '-n', '1', '--format=%s']), 'Single root commit');
    assert.equal(fs.readFileSync(path.join(repo, 'r1.txt'), 'utf8'), '1\n');
    assert.equal(fs.readFileSync(path.join(repo, 'r2.txt'), 'utf8'), '2\n');
  });

  it('rejects non-HEAD commits and merge commits in squash validation', async () => {
    const repo = createTempRepo();
    const base = commitFile(repo, 'base.txt', 'base\n', 'Base');
    git(repo, ['checkout', '-b', 'side']);
    const sideCommit = commitFile(repo, 'side.txt', 'side\n', 'Side commit');

    git(repo, ['checkout', 'main']);
    const mainCommit = commitFile(repo, 'main.txt', 'main\n', 'Main commit');

    // Non-HEAD commit rejection
    const nonHeadCheck = await inspectSquashSelection(repo, [mainCommit, sideCommit]);
    assert.equal(nonHeadCheck.valid, false);
    assert.match(nonHeadCheck.error || '', /not an ancestor of HEAD/i);

    // Merge commit in range rejection
    git(repo, ['merge', '--no-ff', 'side', '-m', 'Merge side']);
    const headCommit = git(repo, ['rev-parse', 'HEAD']);
    const mergeCheck = await inspectSquashSelection(repo, [base, headCommit]);
    assert.equal(mergeCheck.valid, false);
    assert.match(mergeCheck.error || '', /merge commit/i);
  });

  it('handles squash conflicts cleanly and restores original HEAD on abortRebase', async () => {
    const repo = createTempRepo();
    commitFile(repo, 'shared.txt', 'line1\n', 'Base');
    const c1 = commitFile(repo, 'shared.txt', 'from-c1\n', 'Edit in c1');
    commitFile(repo, 'shared.txt', 'from-c2\n', 'Edit in c2 (keep)');
    const c3 = commitFile(repo, 'shared.txt', 'from-c3\n', 'Edit in c3');
    const originalHead = c3;

    // Squashing c1 and c3 across c2 will conflict when replaying c2/c3
    const res = await squashCommits(repo, [c1, c3], 'Conflicting squash');
    assert.equal(res.status, 'conflict');

    const stateDuring = await getRebaseState(repo);
    assert.equal(stateDuring.inProgress, true);

    await abortRebase(repo);

    const stateAfter = await getRebaseState(repo);
    assert.equal(stateAfter.inProgress, false);
    assert.equal(git(repo, ['rev-parse', 'HEAD']), originalHead);
    assert.equal(fs.readFileSync(path.join(repo, 'shared.txt'), 'utf8'), 'from-c3\n');
  });

  it('reverts a single normal commit and creates a revert commit', async () => {
    const repo = createTempRepo();
    commitFile(repo, 'app.txt', 'v1\n', 'Initial v1');
    const c2 = commitFile(repo, 'app.txt', 'v2\n', 'Update to v2');

    const inspection = await inspectRevertSelection(repo, [c2]);
    assert.equal(inspection.valid, true);
    assert.equal(inspection.isMerge, false);
    assert.equal(inspection.commits.length, 1);

    const res = await revertCommits(repo, [c2]);
    assert.equal(res.status, 'ok');
    assert.equal(fs.readFileSync(path.join(repo, 'app.txt'), 'utf8'), 'v1\n');
    assert.match(git(repo, ['log', '-n', '1', '--format=%s']), /^Revert "Update to v2"/);
  });

  it('reverts with --no-commit by staging reverse diff without creating a commit', async () => {
    const repo = createTempRepo();
    commitFile(repo, 'app.txt', 'v1\n', 'Initial v1');
    const c2 = commitFile(repo, 'app.txt', 'v2\n', 'Update to v2');

    const res = await revertCommits(repo, [c2], { noCommit: true });
    assert.equal(res.status, 'ok');
    assert.equal(git(repo, ['rev-parse', 'HEAD']), c2);
    assert.equal(fs.readFileSync(path.join(repo, 'app.txt'), 'utf8'), 'v1\n');
    assert.equal(git(repo, ['diff', '--cached', '--name-only']), 'app.txt');
  });

  it('reverts multiple commits in newest-first order', async () => {
    const repo = createTempRepo();
    commitFile(repo, 'seq.txt', 'line0\n', 'Base');
    const c1 = commitFile(repo, 'seq.txt', 'line0\nline1\n', 'Add line1');
    const c2 = commitFile(repo, 'seq.txt', 'line0\nline1\nline2\n', 'Add line2');

    // Pass oldest-first to verify newest-first ordering inside inspectRevertSelection/revertCommits
    const res = await revertCommits(repo, [c1, c2]);
    assert.equal(res.status, 'ok');
    assert.equal(fs.readFileSync(path.join(repo, 'seq.txt'), 'utf8'), 'line0\n');
    assert.equal(git(repo, ['rev-list', '--count', 'HEAD']), '5');
  });

  it('reverts a merge commit with -m 1 mainline parent', async () => {
    const repo = createTempRepo();
    commitFile(repo, 'main.txt', 'main\n', 'Base');
    git(repo, ['checkout', '-b', 'feature']);
    commitFile(repo, 'feat.txt', 'feat\n', 'Add feature file');
    git(repo, ['checkout', 'main']);
    commitFile(repo, 'main.txt', 'main2\n', 'Main progress');
    git(repo, ['merge', '--no-ff', 'feature', '-m', 'Merge feature']);
    const mergeOid = git(repo, ['rev-parse', 'HEAD']);

    const inspection = await inspectRevertSelection(repo, [mergeOid]);
    assert.equal(inspection.valid, true);
    assert.equal(inspection.isMerge, true);
    assert.equal(inspection.parents.length, 2);

    const res = await revertCommits(repo, [mergeOid], { mainline: 1 });
    assert.equal(res.status, 'ok');
    assert.equal(fs.existsSync(path.join(repo, 'feat.txt')), false);
    assert.equal(fs.readFileSync(path.join(repo, 'main.txt'), 'utf8'), 'main2\n');
  });

  it('detects revert conflicts and restores clean state on abortRevert', async () => {
    const repo = createTempRepo();
    commitFile(repo, 'conflict.txt', 'base\n', 'Base');
    const c1 = commitFile(repo, 'conflict.txt', 'change1\n', 'Change 1');
    const c2 = commitFile(repo, 'conflict.txt', 'change2\n', 'Change 2');

    // Reverting c1 while c2 modified the same line triggers a conflict
    const res = await revertCommits(repo, [c1]);
    assert.equal(res.status, 'conflict');

    const revertState = await getRevertState(repo);
    assert.equal(revertState.inProgress, true);
    const opState = await getOperationState(repo);
    assert.equal(opState.revertInProgress, true);
    assert.equal(opState.rebaseInProgress, false);

    await abortRevert(repo);
    const afterState = await getRevertState(repo);
    assert.equal(afterState.inProgress, false);
    assert.equal(git(repo, ['rev-parse', 'HEAD']), c2);
    assert.equal(fs.readFileSync(path.join(repo, 'conflict.txt'), 'utf8'), 'change2\n');
  });

  it('drops a single HEAD commit and a middle commit while preserving subsequent commits', async () => {
    const repo = createTempRepo();
    commitFile(repo, 'base.txt', 'base\n', 'Base');
    const c1 = commitFile(repo, 'a.txt', 'a\n', 'Commit A');
    const c2 = commitFile(repo, 'b.txt', 'b\n', 'Commit B');
    const c3 = commitFile(repo, 'c.txt', 'c\n', 'Commit C');

    // Drop HEAD (c3)
    const resHead = await dropCommits(repo, [c3]);
    assert.equal(resHead.status, 'ok');
    assert.equal(fs.existsSync(path.join(repo, 'c.txt')), false);
    assert.deepEqual(git(repo, ['log', '--format=%s']).split('\n'), ['Commit B', 'Commit A', 'Base']);

    // Drop middle commit (c1) while keeping c2 (Commit B)
    const resMid = await dropCommits(repo, [c1]);
    assert.equal(resMid.status, 'ok');
    assert.equal(fs.existsSync(path.join(repo, 'a.txt')), false);
    assert.equal(fs.readFileSync(path.join(repo, 'b.txt'), 'utf8'), 'b\n');
    assert.deepEqual(git(repo, ['log', '--format=%s']).split('\n'), ['Commit B', 'Base']);
    assert.notEqual(c2, '');
  });

  it('drops multiple non-contiguous commits cleanly', async () => {
    const repo = createTempRepo();
    commitFile(repo, 'base.txt', 'base\n', 'Base');
    const c1 = commitFile(repo, 'f1.txt', '1\n', 'Drop 1');
    commitFile(repo, 'f2.txt', '2\n', 'Keep 2');
    const c3 = commitFile(repo, 'f3.txt', '3\n', 'Drop 3');
    commitFile(repo, 'f4.txt', '4\n', 'Keep 4');

    const res = await dropCommits(repo, [c3, c1]);
    assert.equal(res.status, 'ok');
    assert.deepEqual(git(repo, ['log', '--format=%s']).split('\n'), ['Keep 4', 'Keep 2', 'Base']);
    assert.equal(fs.existsSync(path.join(repo, 'f1.txt')), false);
    assert.equal(fs.existsSync(path.join(repo, 'f3.txt')), false);
    assert.equal(fs.readFileSync(path.join(repo, 'f2.txt'), 'utf8'), '2\n');
    assert.equal(fs.readFileSync(path.join(repo, 'f4.txt'), 'utf8'), '4\n');
  });

  it('rejects dropping non-HEAD commits, merge commits, and the only commit in repo', async () => {
    // Only commit in repo
    const soloRepo = createTempRepo();
    const onlyCommit = commitFile(soloRepo, 'only.txt', 'only\n', 'Only commit');
    const soloCheck = await inspectDropSelection(soloRepo, [onlyCommit]);
    assert.equal(soloCheck.valid, false);
    assert.match(soloCheck.error || '', /all commits/i);

    // Non-HEAD and merge commit
    const repo = createTempRepo();
    const base = commitFile(repo, 'base.txt', 'base\n', 'Base');
    git(repo, ['checkout', '-b', 'side']);
    const sideCommit = commitFile(repo, 'side.txt', 'side\n', 'Side');

    git(repo, ['checkout', 'main']);
    commitFile(repo, 'main.txt', 'main\n', 'Main');

    const nonHeadCheck = await inspectDropSelection(repo, [sideCommit]);
    assert.equal(nonHeadCheck.valid, false);
    assert.match(nonHeadCheck.error || '', /not an ancestor of HEAD/i);

    git(repo, ['merge', '--no-ff', 'side', '-m', 'Merge side']);
    const mergeCheck = await inspectDropSelection(repo, [base]);
    assert.equal(mergeCheck.valid, false);
    assert.match(mergeCheck.error || '', /merge commit/i);
  });

  it('handles drop conflicts cleanly and restores original HEAD on abortRebase', async () => {
    const repo = createTempRepo();
    commitFile(repo, 'shared.txt', 'base\n', 'Base');
    const c1 = commitFile(repo, 'shared.txt', 'from-c1\n', 'Edit 1');
    const c2 = commitFile(repo, 'shared.txt', 'from-c1\nline2-in-c2\n', 'Edit 2');

    // Dropping c1 while c2 builds on c1's line triggers a conflict
    const res = await dropCommits(repo, [c1]);
    assert.equal(res.status, 'conflict');

    const stateDuring = await getRebaseState(repo);
    assert.equal(stateDuring.inProgress, true);

    await abortRebase(repo);
    const stateAfter = await getRebaseState(repo);
    assert.equal(stateAfter.inProgress, false);
    assert.equal(git(repo, ['rev-parse', 'HEAD']), c2);
    assert.equal(fs.readFileSync(path.join(repo, 'shared.txt'), 'utf8'), 'from-c1\nline2-in-c2\n');
  });
});
