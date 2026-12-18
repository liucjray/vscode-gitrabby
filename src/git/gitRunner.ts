import { execFile } from 'node:child_process';
import * as path from 'node:path';
import { promisify } from 'node:util';
import { RepoInfo } from './types';

const execFileAsync = promisify(execFile);

export const READ_ONLY_GIT_ENV: NodeJS.ProcessEnv = {
  ...process.env,
  GIT_OPTIONAL_LOCKS: '0',
  GIT_NO_LAZY_FETCH: '1',
  GIT_ALLOW_PROTOCOL: '',
};

export class GitError extends Error {
  public readonly exitCode: number | string | undefined;
  public readonly stderr: string;

  constructor(message: string, exitCode?: number | string, stderr = '') {
    super(message);
    this.name = 'GitError';
    this.exitCode = exitCode;
    this.stderr = stderr;
  }
}

export interface RunGitOptions {
  maxBuffer?: number;
  timeoutMs?: number;
}

export async function runGit(
  cwd: string,
  args: string[],
  options: RunGitOptions = {},
): Promise<Buffer> {
  try {
    const { stdout } = await execFileAsync(
      'git',
      ['--no-pager', '-C', cwd, ...args],
      {
        env: READ_ONLY_GIT_ENV,
        encoding: 'buffer',
        maxBuffer: options.maxBuffer ?? 32 * 1024 * 1024,
        timeout: options.timeoutMs ?? 30_000,
        windowsHide: true,
      },
    );
    return stdout as unknown as Buffer;
  } catch (err: unknown) {
    const error = err as {
      code?: number | string;
      stderr?: Buffer | string;
      message?: string;
    };
    const stderrText = Buffer.isBuffer(error.stderr)
      ? error.stderr.toString('utf8').trim()
      : (error.stderr ?? '').trim();
    throw new GitError(
      stderrText || error.message || 'Git command failed.',
      error.code,
      stderrText,
    );
  }
}

export async function runGitText(
  cwd: string,
  args: string[],
  options: RunGitOptions = {},
): Promise<string> {
  const buf = await runGit(cwd, args, options);
  return buf.toString('utf8');
}

export async function getRepoRoot(directory: string): Promise<string> {
  const out = await runGitText(directory, ['rev-parse', '--show-toplevel']);
  return out.replace(/\r?\n$/, '');
}

export async function discoverRepos(directories: string[]): Promise<RepoInfo[]> {
  const seen = new Set<string>();
  const repos: RepoInfo[] = [];

  for (const dir of directories) {
    try {
      const root = await getRepoRoot(dir);
      const normalized = path.resolve(root);
      if (seen.has(normalized)) {
        continue;
      }
      seen.add(normalized);
      repos.push({
        id: normalized,
        name: path.basename(normalized) || normalized,
        root: normalized,
      });
    } catch {
      // Not a git repository; skip.
    }
  }

  return repos;
}
