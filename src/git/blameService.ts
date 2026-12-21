import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { getRepoRoot, runGitText } from './gitRunner';
import { sanitizeControlChars } from './logParser';

export interface BlameLine {
  /** 0-based line number in the file. */
  line: number;
  oid: string;
  author: string;
  /** Unix seconds. */
  time: number;
  summary: string;
  uncommitted: boolean;
}

const ZERO_OID = /^0{40}$/;

export function parseBlame(raw: string): BlameLine[] {
  const meta = new Map<string, { author: string; time: number; summary: string }>();
  const lines: BlameLine[] = [];
  let current: { oid: string; line: number } | null = null;

  for (const row of raw.split('\n')) {
    if (row.startsWith('\t')) {
      if (current) {
        const info = meta.get(current.oid) ?? { author: '', time: 0, summary: '' };
        const uncommitted = ZERO_OID.test(current.oid);
        lines.push({
          line: current.line,
          oid: current.oid,
          author: uncommitted ? 'Not Committed Yet' : info.author,
          time: info.time,
          summary: info.summary,
          uncommitted,
        });
        current = null;
      }
      continue;
    }
    const header = /^([0-9a-f]{40}) \d+ (\d+)(?: \d+)?$/.exec(row);
    if (header) {
      current = { oid: header[1], line: Number.parseInt(header[2], 10) - 1 };
      if (!meta.has(current.oid)) {
        meta.set(current.oid, { author: '', time: 0, summary: '' });
      }
      continue;
    }
    if (!current) {
      continue;
    }
    const info = meta.get(current.oid)!;
    if (row.startsWith('author ')) {
      info.author = sanitizeControlChars(row.slice(7));
    } else if (row.startsWith('author-time ')) {
      info.time = Number.parseInt(row.slice(12), 10) || 0;
    } else if (row.startsWith('summary ')) {
      info.summary = sanitizeControlChars(row.slice(8));
    }
  }
  return lines;
}

/**
 * Blames a file. `contents` blames unsaved editor text instead of the file on disk.
 */
export async function blameFile(filePath: string, contents?: string): Promise<BlameLine[]> {
  const dir = path.dirname(filePath);
  const repoRoot = await getRepoRoot(dir);
  const rel = path.relative(repoRoot, filePath).split(path.sep).join('/');

  let temp: string | null = null;
  try {
    const args = ['blame', '--porcelain'];
    if (contents !== undefined) {
      temp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'rabbygit-blame-')), 'contents');
      fs.writeFileSync(temp, contents);
      args.push('--contents', temp);
    }
    args.push('--', rel);
    return parseBlame(await runGitText(repoRoot, args, { maxBuffer: 256 * 1024 * 1024 }));
  } finally {
    if (temp) {
      fs.rmSync(path.dirname(temp), { recursive: true, force: true });
    }
  }
}

/** Blames a file as it was at `revision` (used for the read-only sides of a commit diff). */
export async function blameAtRevision(repoRoot: string, revision: string, relPath: string): Promise<BlameLine[]> {
  return parseBlame(
    await runGitText(repoRoot, ['blame', '--porcelain', revision, '--', relPath], { maxBuffer: 256 * 1024 * 1024 }),
  );
}
