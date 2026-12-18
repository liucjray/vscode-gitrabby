import * as assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { after, describe, it } from 'node:test';
import { RepoWatcher, resolveGitDirs } from '../git/repoWatcher';

const tempDirs: string[] = [];

function createTempRepo(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gitrabby-watcher-test-'));
  tempDirs.push(dir);
  execFileSync('git', ['init', '-b', 'main'], { cwd: dir });
  execFileSync('git', ['config', 'user.name', 'Test User'], { cwd: dir });
  execFileSync('git', ['config', 'user.email', 'test@example.com'], { cwd: dir });
  fs.writeFileSync(path.join(dir, 'init.txt'), 'init\n', 'utf8');
  execFileSync('git', ['add', 'init.txt'], { cwd: dir });
  execFileSync('git', ['commit', '-m', 'Initial commit'], { cwd: dir });
  return dir;
}

function waitFor(predicate: () => boolean, timeoutMs = 4000): Promise<void> {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const check = () => {
      if (predicate()) {
        resolve();
        return;
      }
      if (Date.now() - start > timeoutMs) {
        reject(new Error(`Timed out after ${timeoutMs}ms waiting for condition`));
        return;
      }
      setTimeout(check, 25);
    };
    check();
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

after(() => {
  for (const dir of tempDirs) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('RepoWatcher', () => {
  it('resolves gitDir and gitCommonDir and triggers debounced onChange on git commit', async () => {
    const repo = createTempRepo();
    const dirs = await resolveGitDirs(repo);
    assert.equal(path.resolve(dirs.gitDir), path.resolve(path.join(repo, '.git')));
    assert.equal(path.resolve(dirs.gitCommonDir), path.resolve(path.join(repo, '.git')));

    let calls = 0;
    const watcher = new RepoWatcher({
      repoRoot: repo,
      enabled: true,
      debounceMs: 120,
      onChange: () => {
        calls += 1;
      },
    });

    try {
      await watcher.start();
      await sleep(80);

      fs.writeFileSync(path.join(repo, 'a.txt'), 'hello\n', 'utf8');
      execFileSync('git', ['add', 'a.txt'], { cwd: repo });
      execFileSync('git', ['commit', '-m', 'Commit A'], { cwd: repo });

      await waitFor(() => calls >= 1);
      assert.ok(calls >= 1);
    } finally {
      watcher.dispose();
    }
  });

  it('debounces rapid bursts of commits and branch updates and stops after dispose()', async () => {
    const repo = createTempRepo();
    let calls = 0;
    const watcher = new RepoWatcher({
      repoRoot: repo,
      enabled: true,
      debounceMs: 180,
      onChange: () => {
        calls += 1;
      },
    });

    await watcher.start();
    await sleep(80);

    // Burst of 3 rapid git operations
    for (let i = 1; i <= 3; i += 1) {
      fs.writeFileSync(path.join(repo, `f${i}.txt`), `${i}\n`, 'utf8');
      execFileSync('git', ['add', `f${i}.txt`], { cwd: repo });
      execFileSync('git', ['commit', '-m', `Burst ${i}`], { cwd: repo });
    }
    execFileSync('git', ['branch', 'feature-test'], { cwd: repo });

    await waitFor(() => calls >= 1);
    await sleep(250);
    // Debounce should coalesce the 4 rapid operations into 1 (or at most 2 if OS event timing spans >180ms)
    assert.ok(calls <= 2, `Expected debounced calls <= 2, got ${calls}`);

    const countBeforeDispose = calls;
    watcher.dispose();

    fs.writeFileSync(path.join(repo, 'after.txt'), 'after\n', 'utf8');
    execFileSync('git', ['add', 'after.txt'], { cwd: repo });
    execFileSync('git', ['commit', '-m', 'After dispose'], { cwd: repo });
    await sleep(300);

    assert.equal(calls, countBeforeDispose);
  });
});
