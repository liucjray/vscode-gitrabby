import * as assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  filterCommitsInMemory,
  parseDecorations,
  parseLogOutput,
  parseShortlogAuthors,
  sanitizeControlChars,
} from '../git/logParser';

describe('logParser', () => {
  it('sanitizes control characters', () => {
    assert.equal(sanitizeControlChars('hello\x00world\x1f\x7f'), 'hello\\x00world\\x1f\\x7f');
    assert.equal(sanitizeControlChars('normal text'), 'normal text');
  });

  it('parses full git decorations into structured ref badges', () => {
    const badges = parseDecorations(
      'HEAD -> refs/heads/main, refs/remotes/origin/main, tag: refs/tags/v1.0.0, refs/heads/feat/ui',
    );
    assert.deepEqual(badges, [
      { name: 'main', fullName: 'refs/heads/main', kind: 'local', isHead: true },
      { name: 'origin/main', fullName: 'refs/remotes/origin/main', kind: 'remote' },
      { name: 'v1.0.0', fullName: 'refs/tags/v1.0.0', kind: 'tag' },
      { name: 'feat/ui', fullName: 'refs/heads/feat/ui', kind: 'local' },
    ]);

    const detached = parseDecorations('HEAD, tag: refs/tags/rc1');
    assert.deepEqual(detached, [
      { name: 'HEAD', fullName: 'HEAD', kind: 'head', isHead: true },
      { name: 'rc1', fullName: 'refs/tags/rc1', kind: 'tag' },
    ]);
  });

  it('parses NUL-delimited log output and detects history limit', () => {
    const records = [
      ['aaa1111000000000000000000000000000000000', 'bbb2222000000000000000000000000000000000', 'HEAD -> refs/heads/main', 'Alice', 'alice@example.com', '2026-12-01', '1796083200', 'Latest commit'],
      ['bbb2222000000000000000000000000000000000', '', '', 'Bob', 'bob@example.com', '2026-11-30', '1795996800', 'Root commit'],
    ];
    const raw = Buffer.from(records.flat().join('\0') + '\0', 'utf8');

    const full = parseLogOutput(raw, 100);
    assert.equal(full.limited, false);
    assert.equal(full.commits.length, 2);
    assert.equal(full.commits[0].shortOid, 'aaa1111');
    assert.deepEqual(full.commits[0].parents, ['bbb2222000000000000000000000000000000000']);
    assert.deepEqual(full.commits[1].parents, []);

    const limited = parseLogOutput(raw, 1);
    assert.equal(limited.limited, true);
    assert.equal(limited.commits.length, 1);
  });

  it('filters commits in memory by hash, subject, author, or ref', () => {
    const records = [
      ['1234567000000000000000000000000000000000', '', 'refs/heads/main', 'Alice', 'alice@example.com', '2026-12-01', '1', 'Fix login bug'],
      ['abcdef0000000000000000000000000000000000', '', 'tag: refs/tags/v2.0', 'Bob', 'bob@example.com', '2026-12-01', '2', 'Release v2'],
    ];
    const { commits } = parseLogOutput(Buffer.from(records.flat().join('\0') + '\0', 'utf8'));

    assert.equal(filterCommitsInMemory(commits, '1234').length, 1);
    assert.equal(filterCommitsInMemory(commits, 'login').length, 1);
    assert.equal(filterCommitsInMemory(commits, 'bob').length, 1);
    assert.equal(filterCommitsInMemory(commits, 'v2.0').length, 1);
    assert.equal(filterCommitsInMemory(commits, 'nonexistent').length, 0);
    assert.equal(filterCommitsInMemory(commits, 'Login', { matchCase: true }).length, 0);
    assert.equal(filterCommitsInMemory(commits, 'login', { matchCase: true }).length, 1);
    assert.equal(filterCommitsInMemory(commits, '^Fix.*bug$', { regex: true }).length, 1);
    assert.equal(filterCommitsInMemory(commits, '[invalid', { regex: true }).length, 0);
  });

  it('parses git shortlog -sne output into structured AuthorInfo entries', () => {
    const raw = [
      '  1002\tAlice <alice@example.com>',
      '   42\tBob Smith <bob+dev@example.com>',
      '',
    ].join('\n');
    const authors = parseShortlogAuthors(raw);
    assert.deepEqual(authors, [
      { name: 'Alice', email: 'alice@example.com', commits: 1002 },
      { name: 'Bob Smith', email: 'bob+dev@example.com', commits: 42 },
    ]);
  });
});
