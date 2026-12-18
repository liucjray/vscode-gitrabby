import * as assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { describe, it } from 'node:test';
import {
  BLOB_SIZE_LIMIT,
  EMPTY_TREE_OID,
  loadBlob,
  loadChanges,
  loadCommitDetails,
  loadMultiCommitChanges,
} from '../git/diffService';
import { discoverRepos, getRepoRoot } from '../git/gitRunner';
import { computeGraphLayout } from '../git/graphLayout';
import { loadAuthors, loadCommits, loadRefs } from '../git/logParser';

function createFixtureRepo(): { dir: string; git: (...args: string[]) => Buffer } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gitrabby-test-'));
  const env = {
    ...process.env,
    GIT_CONFIG_GLOBAL: os.devNull,
    GIT_CONFIG_SYSTEM: os.devNull,
  };

  const git = (...args: string[]): Buffer =>
    execFileSync('git', ['-C', dir, ...args], { env });

  git('init', '-q', '-b', 'main');
  git('config', 'user.email', 'graph@example.invalid');
  git('config', 'user.name', 'Graph Test');

  fs.writeFileSync(path.join(dir, 'module.txt'), 'header\nold line\nfooter\n');
  fs.writeFileSync(path.join(dir, 'old name.txt'), 'retained\n');
  fs.writeFileSync(path.join(dir, 'retired.txt'), 'retired\r\nfinal line');
  fs.writeFileSync(path.join(dir, 'image.bin'), Buffer.from('binary\0old'));
  fs.writeFileSync(path.join(dir, '.gitattributes'), 'marked.asset -diff\n');
  fs.writeFileSync(path.join(dir, 'marked.asset'), 'text bytes\n');
  git('add', '.');
  git('commit', '-qm', 'Initialize fixture');

  git('switch', '-qc', 'topic');
  fs.writeFileSync(path.join(dir, 'topic.txt'), 'topic\n');
  git('add', '.');
  git('commit', '-qm', 'Add topic notes');
  git('tag', '-a', 'test-tag', '-m', 'Tag fixture');
  git('update-ref', 'refs/remotes/origin/topic', 'HEAD');

  git('switch', '-q', 'main');
  fs.writeFileSync(path.join(dir, 'module.txt'), 'header\nnew line\nextra line\nfooter\n');
  git('mv', 'old name.txt', 'new name.txt');
  git('rm', '-q', 'retired.txt');
  fs.writeFileSync(path.join(dir, 'created [1].txt'), 'new file\n');
  fs.writeFileSync(path.join(dir, 'image.bin'), Buffer.from('binary\0newer'));
  fs.writeFileSync(path.join(dir, 'marked.asset'), 'changed text bytes\n');
  fs.writeFileSync(path.join(dir, 'huge.txt'), 'a'.repeat(BLOB_SIZE_LIMIT + 128));
  git('add', '.');
  git('commit', '-qm', 'Update module');
  git('update-ref', 'refs/remotes/origin/main', 'HEAD');

  git('merge', '--no-ff', '-qm', 'Merge topic into main', 'topic');

  return { dir, git };
}

describe('Git read-only integration', () => {
  it('reads commits, refs, graph layout, merge parents, renames, binary/large files without modifying repo', async () => {
    const { dir, git } = createFixtureRepo();

    try {
      const statusBefore = git('status', '--porcelain=v1');
      const refsBefore = git('show-ref');
      const indexBefore = fs.readFileSync(path.join(dir, '.git', 'index'));

      const root = await getRepoRoot(dir);
      assert.equal(path.resolve(root), path.resolve(dir));

      const discovered = await discoverRepos([dir, dir, os.tmpdir()]);
      assert.equal(discovered.length, 1);
      assert.equal(discovered[0].root, path.resolve(dir));

      const refsSnapshot = await loadRefs(root);
      assert.equal(refsSnapshot.headRef, 'refs/heads/main');
      assert.equal(refsSnapshot.detached, false);
      assert.ok(refsSnapshot.refs.some((r) => r.kind === 'local' && r.name === 'main' && r.isCurrent));
      assert.ok(refsSnapshot.refs.some((r) => r.kind === 'remote' && r.name === 'origin/topic'));
      assert.ok(refsSnapshot.refs.some((r) => r.kind === 'tag' && r.name === 'test-tag'));

      const { commits, limited } = await loadCommits(root);
      assert.equal(commits.length, 4);
      assert.equal(limited, false);

      const layout = computeGraphLayout(commits);
      assert.equal(commits[0].parents.length, 2);
      assert.equal(layout[0].width, 2);
      assert.deepEqual(
        new Set(layout[0].outgoing.map((e) => e.toLane)),
        new Set([0, 1]),
      );

      // Root commit changes should all be 'A'
      const rootCommit = commits[commits.length - 1];
      const rootChanges = await loadChanges(root, rootCommit.oid, rootCommit.parents);
      assert.ok(rootChanges.length > 0);
      assert.ok(rootChanges.every((c) => c.status === 'A'));

      // Merge commit parent switching
      const mergeCommit = commits[0];
      const mergeDetails = await loadCommitDetails(root, mergeCommit.oid);
      assert.equal(mergeDetails.parents.length, 2);

      const changesP1 = await loadChanges(root, mergeCommit.oid, mergeCommit.parents, mergeCommit.parents[0]);
      assert.equal(changesP1.length, 1);
      assert.equal(changesP1[0].displayPath, 'topic.txt');

      const changesP2 = await loadChanges(root, mergeCommit.oid, mergeCommit.parents, mergeCommit.parents[1]);
      assert.equal(changesP2.length, 7);

      // Normal commit: modify, rename with spaces, delete, add with brackets, binary, -diff attr, >1MiB
      const updateCommit = commits.find((c) => c.subject === 'Update module');
      assert.ok(updateCommit);
      const updateChanges = await loadChanges(root, updateCommit.oid, updateCommit.parents);

      const renamed = updateChanges.find((c) => c.newPath === 'new name.txt');
      assert.ok(renamed);
      assert.equal(renamed.status, 'R');
      assert.equal(renamed.oldPath, 'old name.txt');

      const addedSpecial = updateChanges.find((c) => c.newPath === 'created [1].txt');
      assert.ok(addedSpecial);
      assert.equal(addedSpecial.status, 'A');
      const addedLeft = await loadBlob(root, addedSpecial.oldOid, addedSpecial.oldMode);
      assert.equal(addedLeft.buffer.length, 0);
      const addedRight = await loadBlob(root, addedSpecial.newOid, addedSpecial.newMode, 'created [1].txt', updateCommit.oid);
      assert.equal(addedRight.buffer.toString('utf8'), 'new file\n');

      const deleted = updateChanges.find((c) => c.oldPath === 'retired.txt');
      assert.ok(deleted);
      assert.equal(deleted.status, 'D');

      const binary = updateChanges.find((c) => c.newPath === 'image.bin');
      assert.ok(binary);
      const binaryBlob = await loadBlob(root, binary.newOid, binary.newMode, 'image.bin', updateCommit.oid);
      assert.equal(binaryBlob.isBinary, true);

      const attrBinary = updateChanges.find((c) => c.newPath === 'marked.asset');
      assert.ok(attrBinary);
      const attrBlob = await loadBlob(root, attrBinary.newOid, attrBinary.newMode, 'marked.asset', updateCommit.oid);
      assert.equal(attrBlob.isBinary, true);

      const huge = updateChanges.find((c) => c.newPath === 'huge.txt');
      assert.ok(huge);
      const hugeBlob = await loadBlob(root, huge.newOid, huge.newMode, 'huge.txt', updateCommit.oid);
      assert.equal(hugeBlob.isTooLarge, true);

      // Ref filter (single & multi-ref) + Author filter + loadAuthors
      const topicOnly = await loadCommits(root, { ref: 'refs/heads/topic' });
      assert.equal(topicOnly.commits.length, 2);

      const multiRef = await loadCommits(root, { refs: ['refs/heads/topic', 'refs/heads/main'] });
      assert.equal(multiRef.commits.length, 4);

      const authorFiltered = await loadCommits(root, { author: 'graph@example.invalid' });
      assert.equal(authorFiltered.commits.length, 4);

      const authorNone = await loadCommits(root, { author: 'nobody@example.invalid' });
      assert.equal(authorNone.commits.length, 0);

      const authorsData = await loadAuthors(root);
      assert.equal(authorsData.authors.length, 1);
      assert.equal(authorsData.authors[0].name, 'Graph Test');
      assert.equal(authorsData.authors[0].email, 'graph@example.invalid');
      assert.equal(authorsData.authors[0].commits, 4);
      assert.equal(authorsData.currentUser.name, 'Graph Test');
      assert.equal(authorsData.currentUser.email, 'graph@example.invalid');

      // Verify repo untouched
      assert.deepEqual(git('status', '--porcelain=v1'), statusBefore);
      assert.deepEqual(git('show-ref'), refsBefore);
      assert.deepEqual(fs.readFileSync(path.join(dir, '.git', 'index')), indexBefore);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('enforces the 1000+ commit limit and sets limited=true', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gitrabby-limit-'));
    const env = {
      ...process.env,
      GIT_CONFIG_GLOBAL: os.devNull,
      GIT_CONFIG_SYSTEM: os.devNull,
    };
    const git = (args: string[], input?: string): Buffer =>
      execFileSync('git', ['-C', dir, ...args], { env, input });

    try {
      git(['init', '-q', '-b', 'main']);
      // Use git fast-import to create 1005 commits in milliseconds
      let stream = '';
      for (let i = 1; i <= 1005; i += 1) {
        const ts = 1700000000 + i;
        stream += `commit refs/heads/main\n`;
        stream += `mark :${i}\n`;
        stream += `committer Graph Test <graph@example.invalid> ${ts} +0000\n`;
        const msg = `Commit ${i}\n`;
        stream += `data ${Buffer.byteLength(msg)}\n${msg}`;
        if (i > 1) {
          stream += `from :${i - 1}\n`;
        }
        stream += `M 100644 inline file.txt\ndata 2\n${i % 10}\n`;
      }
      git(['fast-import', '--quiet'], stream);

      const result = await loadCommits(dir);
      assert.equal(result.commits.length, 1000);
      assert.equal(result.limited, true);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('computes combined multi-commit diff including cancelled-out identical files and root commits', async () => {
    const { dir, git } = createFixtureRepo();
    try {
      // 1) Root commit
      fs.writeFileSync(path.join(dir, 'CLAUDE.md'), 'initial\n', 'utf8');
      git('add', 'CLAUDE.md');
      git('commit', '-m', 'Root commit');
      const cRoot = git('rev-parse', 'HEAD').toString('utf8').trim();

      // 2) Commit modifying CLAUDE.md + a.txt
      fs.writeFileSync(path.join(dir, 'CLAUDE.md'), 'changed\n', 'utf8');
      fs.writeFileSync(path.join(dir, 'a.txt'), 'a1\n', 'utf8');
      git('add', 'CLAUDE.md', 'a.txt');
      git('commit', '-m', '000');
      const c000 = git('rev-parse', 'HEAD').toString('utf8').trim();

      // 3) Revert CLAUDE.md back to 'initial\n' and edit b.txt
      fs.writeFileSync(path.join(dir, 'CLAUDE.md'), 'initial\n', 'utf8');
      fs.writeFileSync(path.join(dir, 'b.txt'), 'b1\n', 'utf8');
      git('add', 'CLAUDE.md', 'b.txt');
      git('commit', '-m', 'Revert "000"');
      const cRev = git('rev-parse', 'HEAD').toString('utf8').trim();

      // Case A: multi-select 000 + Revert "000" -> CLAUDE.md identical, a.txt & b.txt added
      const resRevert = await loadMultiCommitChanges(dir, [
        { oid: c000, parents: [cRoot] },
        { oid: cRev, parents: [c000] },
      ]);
      assert.equal(resRevert.baseOid, cRoot);
      assert.equal(resRevert.targetOid, cRev);

      const claudeChange = resRevert.changes.find((c) => c.displayPath === 'CLAUDE.md');
      assert.ok(claudeChange, 'Expected CLAUDE.md in multi-commit changes');
      assert.equal(claudeChange.identical, true);
      assert.equal(claudeChange.oldOid, claudeChange.newOid);

      const blobLeft = await loadBlob(dir, claudeChange.oldOid, claudeChange.oldMode, 'CLAUDE.md', resRevert.baseOid);
      const blobRight = await loadBlob(dir, claudeChange.newOid, claudeChange.newMode, 'CLAUDE.md', resRevert.targetOid);
      assert.equal(blobLeft.buffer.toString('utf8'), 'initial\n');
      assert.equal(blobRight.buffer.toString('utf8'), 'initial\n');

      // Case B: multi-select 2 consecutive commits editing same + different files
      fs.writeFileSync(path.join(dir, 'a.txt'), 'a2\n', 'utf8');
      git('add', 'a.txt');
      git('commit', '-m', 'Update a.txt');
      const cA2 = git('rev-parse', 'HEAD').toString('utf8').trim();

      const resNet = await loadMultiCommitChanges(dir, [
        { oid: cRev, parents: [c000] },
        { oid: cA2, parents: [cRev] },
      ]);
      assert.equal(resNet.baseOid, c000);
      assert.equal(resNet.targetOid, cA2);
      const aChange = resNet.changes.find((c) => c.displayPath === 'a.txt');
      const bChange = resNet.changes.find((c) => c.displayPath === 'b.txt');
      assert.ok(aChange);
      assert.ok(bChange);
      const aNew = await loadBlob(dir, aChange.newOid, aChange.newMode, 'a.txt', resNet.targetOid);
      assert.equal(aNew.buffer.toString('utf8'), 'a2\n');

      // Case C: multi-select including root commit compares against empty tree
      const resRoot = await loadMultiCommitChanges(dir, [
        { oid: cRoot, parents: [] },
        { oid: c000, parents: [cRoot] },
      ]);
      assert.equal(resRoot.baseOid, EMPTY_TREE_OID);
      assert.equal(resRoot.targetOid, c000);
      assert.ok(resRoot.changes.some((c) => c.displayPath === 'CLAUDE.md' && c.status === 'A'));
      assert.ok(resRoot.changes.some((c) => c.displayPath === 'a.txt' && c.status === 'A'));
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
