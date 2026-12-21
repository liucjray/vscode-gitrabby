import * as assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { after, describe, it } from 'node:test';
import { formatDate, heatColor, heatPositions, label, lineHeightPx } from '../blameFormat';
import { blameFile, parseBlame } from '../git/blameService';

const dirs: string[] = [];
after(() => dirs.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));

describe('blame', () => {
  it('blames committed, edited and unsaved lines', async () => {
    const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'rabbygit-blame-test-'));
    dirs.push(repo);
    const git = (...a: string[]) => execFileSync('git', a, { cwd: repo, encoding: 'utf8' }).trim();
    git('init', '-q', '-b', 'main');
    git('config', 'user.name', 'Alice');
    git('config', 'user.email', 'a@example.com');
    const file = path.join(repo, 'a.txt');
    fs.writeFileSync(file, 'one\ntwo\n');
    git('add', '.');
    git('commit', '-q', '-m', 'first commit');
    git('config', 'user.name', 'Bob');
    fs.writeFileSync(file, 'one\nTWO\nthree\n');
    git('commit', '-qam', 'second commit');

    const lines = await blameFile(file);
    assert.deepEqual(lines.map((l) => [l.line, l.author, l.summary]), [
      [0, 'Alice', 'first commit'],
      [1, 'Bob', 'second commit'],
      [2, 'Bob', 'second commit'],
    ]);

    const unsaved = await blameFile(file, 'one\nTWO\nthree\nfour\n');
    assert.equal(unsaved[3].uncommitted, true);
    assert.equal(unsaved[3].author, 'Not Committed Yet');
    assert.equal(unsaved[0].author, 'Alice');
  });

  it('parses porcelain output with repeated commits', () => {
    const oid = 'a'.repeat(40);
    const raw = `${oid} 1 1 2\nauthor Zed\nauthor-time 100\nsummary s\nfilename f\n\tx\n${oid} 2 2\n\ty\n`;
    assert.deepEqual(parseBlame(raw).map((l) => [l.line, l.author, l.time]), [[0, 'Zed', 100], [1, 'Zed', 100]]);
  });

  it('formats dates, labels and heat colours', () => {
    const now = new Date(2026, 11, 21, 12);
    const at = (y: number, m: number, d: number) => new Date(y, m - 1, d, 9).getTime() / 1000;
    assert.equal(formatDate(at(2026, 12, 21), now), 'Today');
    assert.equal(formatDate(at(2026, 12, 20), now), 'Yesterday');
    assert.equal(formatDate(at(2026, 1, 7), now), '2026/1/7');

    const line = { line: 0, oid: 'b'.repeat(40), author: 'Averylongauthorname', time: at(2026, 1, 7), summary: '', uncommitted: false };
    assert.equal(label({ ...line, author: 'Topias Tsui' }, now).replace(/\u00a0/g, ' ').trimEnd(), '2026/1/7   Topias');
    assert.equal(label(line, now).length, 21);
    assert.ok(label(line, now).includes('…'));

    assert.equal(lineHeightPx(12, 1.8), 22);
    assert.equal(lineHeightPx(12, 20), 20);
    assert.equal(lineHeightPx(12, 0, 'linux'), 16);
    assert.equal(lineHeightPx(0, 1.5), 21);
    assert.equal(heatColor(0), '#4a3535');
    assert.equal(heatColor(1), '#3a4d3a');
    const pos = heatPositions([
      { ...line, oid: '1'.repeat(40), time: 10 },
      { ...line, oid: '2'.repeat(40), time: 20 },
      { ...line, oid: '3'.repeat(40), time: 30 },
    ]);
    assert.deepEqual([...pos.values()], [0, 0.5, 1]);
  });
});
