import * as fs from 'node:fs';
import * as path from 'node:path';
import { runGitText } from './gitRunner';

export interface GitDirs {
  gitDir: string;
  gitCommonDir: string;
}

export interface RepoWatcherOptions {
  repoRoot: string;
  enabled: boolean;
  intervalSeconds?: number;
  debounceMs?: number;
  onChange: () => void;
}

const ROOT_WATCHED_FILES = new Set([
  'HEAD',
  'packed-refs',
  'REBASE_HEAD',
  'REVERT_HEAD',
  'MERGE_HEAD',
]);

export async function resolveGitDirs(repoRoot: string): Promise<GitDirs> {
  const out = await runGitText(repoRoot, [
    'rev-parse',
    '--path-format=absolute',
    '--git-dir',
    '--git-common-dir',
  ]);
  const lines = out
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const gitDir = lines[0] || path.join(repoRoot, '.git');
  const gitCommonDir = lines[1] || gitDir;
  return { gitDir, gitCommonDir };
}

export class RepoWatcher {
  private readonly repoRoot: string;
  private readonly enabled: boolean;
  private readonly intervalSeconds: number;
  private readonly debounceMs: number;
  private readonly onChange: () => void;

  private readonly watchers: fs.FSWatcher[] = [];
  private debounceTimer: ReturnType<typeof setTimeout> | null = null;
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private disposed = false;

  constructor(options: RepoWatcherOptions) {
    this.repoRoot = options.repoRoot;
    this.enabled = options.enabled;
    this.intervalSeconds = Math.max(0, options.intervalSeconds ?? 0);
    this.debounceMs = Math.max(50, options.debounceMs ?? 400);
    this.onChange = options.onChange;
  }

  public async start(): Promise<void> {
    if (this.disposed) {
      return;
    }

    if (this.enabled) {
      try {
        const { gitDir, gitCommonDir } = await resolveGitDirs(this.repoRoot);
        if (this.disposed) {
          return;
        }
        this.attachWatchers(gitDir, gitCommonDir);
      } catch {
        // Ignore watcher setup errors if repo is unavailable.
      }
    }

    if (this.intervalSeconds > 0 && !this.disposed) {
      this.pollTimer = setInterval(() => {
        if (!this.disposed) {
          this.onChange();
        }
      }, this.intervalSeconds * 1000);
    }
  }

  private attachWatchers(gitDir: string, gitCommonDir: string): void {
    // 1. Watch <gitDir> for HEAD, packed-refs, REBASE_HEAD, REVERT_HEAD, MERGE_HEAD
    this.watchDir(gitDir, false, (filename) => {
      if (!filename) {
        return true;
      }
      if (filename.endsWith('.lock')) {
        return false;
      }
      return ROOT_WATCHED_FILES.has(filename);
    });

    // 2. Watch <gitDir>/logs for reflog updates (commits, resets, rebases, reverts)
    const logsDir = path.join(gitDir, 'logs');
    if (fs.existsSync(logsDir)) {
      this.watchDir(logsDir, false, (filename) => {
        if (!filename) {
          return true;
        }
        return !filename.endsWith('.lock');
      });
    }

    // 3. Watch <gitCommonDir>/refs for branch/remote/tag updates
    const refsDir = path.join(gitCommonDir, 'refs');
    if (fs.existsSync(refsDir)) {
      const ok = this.watchDir(refsDir, true, (filename) => {
        if (!filename) {
          return true;
        }
        return !filename.endsWith('.lock');
      });
      if (!ok) {
        this.watchRefsFallback(refsDir);
      }
    }
  }

  private watchRefsFallback(refsDir: string): void {
    const queue = [refsDir];
    while (queue.length > 0) {
      const dir = queue.pop()!;
      this.watchDir(dir, false, (filename) => !filename || !filename.endsWith('.lock'));
      try {
        const entries = fs.readdirSync(dir, { withFileTypes: true });
        for (const entry of entries) {
          if (entry.isDirectory()) {
            queue.push(path.join(dir, entry.name));
          }
        }
      } catch {
        // Ignore transient directory read errors.
      }
    }
  }

  private watchDir(
    dirPath: string,
    recursive: boolean,
    filter: (filename: string | null) => boolean,
  ): boolean {
    try {
      const watcher = fs.watch(dirPath, { recursive }, (_eventType, filename) => {
        if (this.disposed) {
          return;
        }
        const name = typeof filename === 'string' ? filename : null;
        if (filter(name)) {
          this.scheduleChange();
        }
      });
      watcher.on('error', () => {
        // Swallow watcher errors cleanly.
      });
      this.watchers.push(watcher);
      return true;
    } catch {
      return false;
    }
  }

  private scheduleChange(): void {
    if (this.disposed) {
      return;
    }
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
    }
    this.debounceTimer = setTimeout(() => {
      this.debounceTimer = null;
      if (!this.disposed) {
        this.onChange();
      }
    }, this.debounceMs);
  }

  public dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    while (this.watchers.length > 0) {
      try {
        this.watchers.pop()?.close();
      } catch {
        // Ignore close errors.
      }
    }
  }
}
