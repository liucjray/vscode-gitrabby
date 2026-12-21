import * as assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { after, describe, it } from 'node:test';
import { checkoutRef, renameBranch, validateBranchName } from '../git/writeService';

const dirs: string[] = [];
after(() => dirs.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));

function makeRepo(): { repo: string; git: (...a: string[]) => string } {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'rabbygit-branch-test-'));
  dirs.push(repo);
  const git = (...a: string[]) => execFileSync('git', a, { cwd: repo, encoding: 'utf8' }).trim();
  git('init', '-q', '-b', 'main');
  git('config', 'user.name', 'Alice');
  git('config', 'user.email', 'a@example.com');
  fs.writeFileSync(path.join(repo, 'a.txt'), 'one\n');
  git('add', '.');
  git('commit', '-q', '-m', 'first');
  return { repo, git };
}

describe('branch actions', () => {
  it('checks out local branches and tags', async () => {
    const { repo, git } = makeRepo();
    git('branch', 'feature');
    git('tag', 'v1');
    assert.equal(await checkoutRef(repo, 'refs/heads/feature'), 'feature');
    assert.equal(git('rev-parse', '--abbrev-ref', 'HEAD'), 'feature');
    assert.equal(await checkoutRef(repo, 'refs/tags/v1'), 'v1');
    assert.equal(git('rev-parse', '--abbrev-ref', 'HEAD'), 'HEAD');
  });

  it('checks out a remote branch as a tracking branch', async () => {
    const { repo, git } = makeRepo();
    const remote = fs.mkdtempSync(path.join(os.tmpdir(), 'rabbygit-remote-test-'));
    dirs.push(remote);
    execFileSync('git', ['clone', '-q', '--bare', repo, remote]);
    git('remote', 'add', 'origin', remote);
    git('branch', 'topic');
    git('push', '-q', 'origin', 'topic');
    git('branch', '-D', 'topic');
    git('fetch', '-q', 'origin');
    assert.equal(await checkoutRef(repo, 'refs/remotes/origin/topic'), 'topic');
    assert.equal(git('rev-parse', '--abbrev-ref', 'HEAD'), 'topic');
    assert.equal(git('rev-parse', '--abbrev-ref', 'topic@{upstream}'), 'origin/topic');
  });

  it('rejects refs it cannot check out', async () => {
    const { repo } = makeRepo();
    await assert.rejects(checkoutRef(repo, '--detach'));
    await assert.rejects(checkoutRef(repo, 'refs/heads/-x'));
  });

  it('renames a branch and refuses invalid or existing names', async () => {
    const { repo, git } = makeRepo();
    git('branch', 'old');
    git('branch', 'taken');
    await renameBranch(repo, 'old', 'dev/new');
    assert.match(git('branch', '--list', 'dev/new'), /dev\/new/);
    assert.equal(git('branch', '--list', 'old'), '');
    await assert.rejects(renameBranch(repo, 'dev/new', 'bad name'));
    await assert.rejects(renameBranch(repo, 'dev/new', 'taken'));
    assert.equal(await validateBranchName(repo, 'ok/name'), null);
    assert.ok(await validateBranchName(repo, '-x'));
    assert.ok(await validateBranchName(repo, 'a..b'));
  });
});
