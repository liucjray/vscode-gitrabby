# GitRabby

The GitRabby panel has two tabs: **Log**, and **Commit**, a PhpStorm-style commit view where you check files, open diffs, amend, roll back, and commit or commit and push.

High-density Git Log, multi-lane commit graph, and side-by-side diff viewer for VS Code inspired by PhpStorm's Git tool window.

## Git Blame

Right-click the line-number area (or the editor) and choose **Annotate with Git Blame**. Each line gets a coloured "date author" label, newest commits in green and oldest in red. Hover a label for the commit message and a **Show in GitRabby Log** link that selects the commit in the Git Log that is already open. Choose **Close Git Blame Annotations** to remove them.

## Diff Shortcuts

In a diff opened by GitRabby: `Esc` closes it, `F7` / `Shift+F7` go to the next / previous difference and continue into the next / previous file, wrapping around from the last file to the first.

If another keymap extension (such as JetBrains Keybindings) also binds `F7`, override it in your `keybindings.json` with `gitrabby.nextChange` / `gitrabby.previousChange` and `"when": "gitrabby.diffActive && editorTextFocus"`.

## Quick Install

Install the latest `.vsix` from [GitHub Releases](https://github.com/liucjray/vscode-rabby-git/releases/latest) (no Node.js required):

```bash
curl -fsSL -o gitrabby.vsix https://github.com/liucjray/vscode-rabby-git/releases/latest/download/gitrabby.vsix
code --install-extension gitrabby.vsix --force
```

## Build & Install from Source

```bash
git clone https://github.com/liucjray/vscode-rabby-git.git
cd vscode-rabby-git && npm ci && npm run package
code --install-extension gitrabby-*.vsix --force
```

## Features

- **PhpStorm-style 3-Pane Git Log**:
  - **Left Pane**: Hierarchical slash-grouped branch & tag tree (`Local`, `Remote`, `Tags`, `HEAD (Current Branch)`) with live search and automatic `HEAD` path expansion.
  - **Center Pane**: Multi-lane SVG commit graph (hollow ring node on `HEAD`), muted merge subjects, right-aligned ref badges, relative/local timestamps, and inline `Text or hash` (`.*` Regex, `Cc` Match Case), `Branch`, `User`, and `Date` filters.
  - **Right Pane**: Changed Files tree/flat view on top + Commit Details on bottom with a draggable horizontal splitter.
- **Native Diff & Multi-Commit Combined Diff**:
  - Click any changed file to open a native `vscode.diff` side-by-side view.
  - Multi-select 2+ commits (`Shift+Click` / `Ctrl+Click`) to inspect the combined net diff (`parent(oldest) ↔ newest`), including cancelled-out `(identical)` files.
- **Jump to Source (`F4`)**: Press `F4` (or right-click → `Jump to Source`) from either the Changed Files list or a GitRabby diff editor to open the working-tree file.
- **Commit Actions** (via right-click context menu):
  - **Squash Commits...** (contiguous, non-contiguous, and `--root` squashes with auto-stash and conflict recovery)
  - **Reset Current Branch to Here...** (`Soft`, `Mixed`, `Hard`)
  - **Revert Commit...** (single, multi-commit, `--no-commit`, merge parent `-m`, and conflict recovery)
  - **Drop Commit...** (single or multi-commit with auto-stash and conflict recovery)
  - **Copy Revision Number**
- **Branch Actions** (right-click a branch or tag in the left tree): **Checkout** (local branch, remote branch as a tracking branch, or tag as detached HEAD) and **Rename...** (local branches).
- **Auto-Refresh**: Event-driven `.git` watcher (`HEAD`, `logs/`, `refs/`) with 400ms debouncing, visibility-aware deferred refresh, and optional interval polling.
- **WSL & Remote Ready**: Works seamlessly in both local VS Code and Windows VS Code + WSL Remote (`extensionKind: ["workspace", "ui"]`).

## Shortcuts & Settings

### Keyboard Shortcuts

- `Ctrl+Alt+Shift+G` (`Cmd+Alt+Shift+G` on macOS): **GitRabby: Open Git Log**
- `F4`: **GitRabby: Jump to Source** (in Changed Files list or GitRabby diff editor)

### Settings

- `gitrabby.openLocation` (`"panel"` | `"editor"`, default `"panel"`): Where to open Git Log when running **GitRabby: Open Git Log**.
- `gitrabby.historyLimit` (`number`, default `1000`): Maximum number of commits to load per query (`50`–`20000`).
- `gitrabby.autoRefresh` (`boolean`, default `true`): Automatically refresh Git Log when commits, branches, or refs change in `.git`.
- `gitrabby.autoRefreshIntervalSeconds` (`number`, default `0`): Optional periodic refresh interval in seconds (`0` disables polling).
