import * as assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { after, describe, it } from 'node:test';
import {
  commitFiles,
  loadCommitStatus,
  pushCurrentBranch,
  rollbackFiles,
} from '../git/commitService';

const tempDirs: string[] = [];
const git = (cwd: string, ...args: string[]) =>
  execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
const write = (repo: string, name: string, text: string) =>
  fs.writeFileSync(path.join(repo, name), text);
const read = (repo: string, name: string) => fs.readFileSync(path.join(repo, name), 'utf8');

function tempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rabbycommit-test-'));
  tempDirs.push(dir);
  return dir;
}

function createRepo(): string {
  const repo = tempDir();
  git(repo, 'init', '-q', '-b', 'main');
  git(repo, 'config', 'user.name', 'Test User');
  git(repo, 'config', 'user.email', 'test@example.com');
  for (const name of ['a.txt', 'b.txt', 'gone.txt']) {
    write(repo, name, `${name} v1\n`);
  }
  git(repo, 'add', '.');
  git(repo, 'commit', '-q', '-m', 'init');
  return repo;
}

const summary = async (repo: string) =>
  (await loadCommitStatus(repo)).files.map((f) => `${f.status} ${f.path}`).sort();

after(() => tempDirs.forEach((dir) => fs.rmSync(dir, { recursive: true, force: true })));

describe('commitService', () => {
  it('commits only the checked files, keeping other staged changes', async () => {
    const repo = createRepo();
    write(repo, 'a.txt', 'a v2\n');
    write(repo, 'b.txt', 'b v2\n');
    git(repo, 'add', 'b.txt');
    write(repo, 'new [1].txt', 'new\n');
    write(repo, 'skip.txt', 'skip\n');
    fs.rmSync(path.join(repo, 'gone.txt'));

    await commitFiles(repo, ['a.txt', 'new [1].txt', 'gone.txt'], '#1 subject', false);

    assert.equal(git(repo, 'log', '-1', '--format=%s'), '#1 subject');
    assert.equal(
      git(repo, 'show', '--name-status', '--format=', 'HEAD'),
      'M\ta.txt\nD\tgone.txt\nA\tnew [1].txt',
    );
    assert.deepEqual(await summary(repo), ['? skip.txt', 'M b.txt']);
  });

  it('commits a rename as a whole and can amend only the message', async () => {
    const repo = createRepo();
    git(repo, 'mv', 'a.txt', 'c.txt');
    await commitFiles(repo, ['c.txt'], 'rename', false);
    assert.equal(git(repo, 'show', '--name-status', '--format=', '-M', 'HEAD'), 'R100\ta.txt\tc.txt');

    write(repo, 'b.txt', 'b staged\n');
    git(repo, 'add', 'b.txt');
    await commitFiles(repo, [], 'renamed', true);
    assert.equal(git(repo, 'log', '--format=%s'), 'renamed\ninit');
    assert.deepEqual(await summary(repo), ['M b.txt']);
  });

  it('leaves unversioned files unversioned when a hook rejects the commit', async () => {
    const repo = createRepo();
    write(repo, '.git/hooks/pre-commit', '#!/bin/sh\nexit 1\n');
    fs.chmodSync(path.join(repo, '.git/hooks/pre-commit'), 0o755);
    write(repo, 'new.txt', 'new\n');
    await assert.rejects(commitFiles(repo, ['new.txt'], 'msg', false));
    assert.deepEqual(await summary(repo), ['? new.txt']);
  });

  it('rejects empty messages, empty selections and stale paths', async () => {
    const repo = createRepo();
    write(repo, 'a.txt', 'a v2\n');
    await assert.rejects(commitFiles(repo, ['a.txt'], '  ', false), /message/);
    await assert.rejects(commitFiles(repo, [], 'msg', false), /at least one/);
    await assert.rejects(commitFiles(repo, ['b.txt'], 'msg', false), /out of date/);
  });

  it('rolls back to HEAD without deleting new files', async () => {
    const repo = createRepo();
    write(repo, 'a.txt', 'dirty\n');
    fs.rmSync(path.join(repo, 'gone.txt'));
    write(repo, 'added.txt', 'keep me\n');
    git(repo, 'add', 'added.txt');
    git(repo, 'mv', 'b.txt', 'moved.txt');

    await rollbackFiles(repo, ['a.txt', 'gone.txt', 'added.txt', 'moved.txt']);

    assert.equal(read(repo, 'a.txt'), 'a.txt v1\n');
    assert.equal(read(repo, 'gone.txt'), 'gone.txt v1\n');
    assert.equal(read(repo, 'b.txt'), 'b.txt v1\n');
    assert.equal(read(repo, 'added.txt'), 'keep me\n');
    assert.deepEqual(await summary(repo), ['? added.txt', '? moved.txt']);
  });

  it('pushes a new branch with an upstream and then pushes again', async () => {
    const repo = createRepo();
    const remote = tempDir();
    git(remote, 'init', '-q', '--bare');
    git(repo, 'remote', 'add', 'origin', remote);

    await pushCurrentBranch(repo);
    assert.equal((await loadCommitStatus(repo)).lastCommitPushed, true);

    write(repo, 'a.txt', 'a v2\n');
    await commitFiles(repo, ['a.txt'], 'second', false);
    await pushCurrentBranch(repo);
    assert.equal(git(remote, 'rev-parse', 'main'), git(repo, 'rev-parse', 'HEAD'));
  });
});
