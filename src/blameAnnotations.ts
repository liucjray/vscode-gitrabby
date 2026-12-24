import * as path from 'node:path';
import * as vscode from 'vscode';
import { formatDate, heatColor, heatPositions, label, lineHeightPx } from './blameFormat';
import { blameAtRevision, blameFile, BlameLine } from './git/blameService';
import { getRepoRoot } from './git/gitRunner';
import { GIT_READONLY_SCHEME } from './providers/readonlyUri';
import { revealCommitInLog } from './webview/gitLogController';

const ACTIVE_KEY = 'gitrabby.blameActive';
const SHOW_COMMAND = 'gitrabby.showCommitInLog';

/** Decoration types per annotated editor, so closing is just disposing them. */
const annotated = new Map<string, vscode.TextEditorDecorationType[]>();
/** Editor instances that currently carry the decorations (a reopened tab is a new instance). */
const decorated = new WeakSet<vscode.TextEditor>();
const cache = new Map<string, { lines: BlameLine[]; repoRoot: string }>();

function clear(key: string): void {
  annotated.get(key)?.forEach((type) => type.dispose());
  annotated.delete(key);
  cache.delete(key);
}

function updateContext(): void {
  const editor = vscode.window.activeTextEditor;
  // In a diff the focused side may be a read-only copy; the file side counts too.
  const active =
    !!editor &&
    (annotated.has(editor.document.uri.toString()) ||
      (editor.document.uri.scheme !== 'file' && editor.document.uri.scheme !== GIT_READONLY_SCHEME &&
        vscode.window.visibleTextEditors.some((e) => annotated.has(e.document.uri.toString()))));
  void vscode.commands.executeCommand('setContext', ACTIVE_KEY, active);
}

function hover(line: BlameLine, repoRoot: string): vscode.MarkdownString {
  const md = new vscode.MarkdownString(undefined, false);
  md.isTrusted = { enabledCommands: [SHOW_COMMAND] };
  if (line.uncommitted) {
    md.appendText('Not committed yet');
    return md;
  }
  md.appendMarkdown(`**${line.oid.slice(0, 8)}** · `);
  md.appendText(`${line.author}, ${formatDate(line.time)}\n\n${line.summary}\n\n`);
  const args = encodeURIComponent(JSON.stringify([line.oid, repoRoot]));
  md.appendMarkdown(`[Show in GitRabby Log](command:${SHOW_COMMAND}?${args})`);
  return md;
}

function render(editor: vscode.TextEditor, lines: BlameLine[], repoRoot: string): void {
  const key = editor.document.uri.toString();
  clear(key);
  const positions = heatPositions(lines);
  const now = new Date();
  // Filling the whole line height keeps the coloured blocks free of gaps between rows.
  const config = vscode.workspace.getConfiguration('editor', editor.document.uri);
  const height = lineHeightPx(config.get<number>('fontSize') ?? 14, config.get<number>('lineHeight') ?? 0);
  const byCommit = new Map<string, BlameLine[]>();
  lines.forEach((l) => byCommit.set(l.oid, [...(byCommit.get(l.oid) ?? []), l]));

  const types: vscode.TextEditorDecorationType[] = [];
  // Split views of the same file share the annotation.
  const targets = vscode.window.visibleTextEditors.filter((e) => e.document.uri.toString() === key);
  if (!targets.includes(editor)) targets.push(editor);
  for (const [oid, group] of byCommit) {
    const type = vscode.window.createTextEditorDecorationType({
      before: {
        contentText: label(group[0], now),
        backgroundColor: heatColor(positions.get(oid) ?? 0),
        color: new vscode.ThemeColor('editorLineNumber.activeForeground'),
        margin: '0 1.5ch 0 0',
        height: `${height}px`,
        textDecoration: `none; line-height: ${height}px; vertical-align: top`,
      },
    });
    types.push(type);
    const message = hover(group[0], repoRoot);
    const options = group
      .filter((l) => l.line < editor.document.lineCount)
      .map((l) => ({ range: new vscode.Range(l.line, 0, l.line, 0), hoverMessage: message }));
    for (const target of targets) {
      target.setDecorations(type, options);
    }
  }
  targets.forEach((target) => decorated.add(target));
  annotated.set(key, types);
  cache.set(key, { lines, repoRoot });
  updateContext();
}

/** The editor a menu command was invoked on: the file URI it passes, else the focused one. */
function targetEditor(arg?: unknown): vscode.TextEditor | undefined {
  // The editor menu passes the file URI; the line-number menu passes { uri, lineNumber }.
  const uri = arg instanceof vscode.Uri ? arg : (arg as { uri?: unknown } | undefined)?.uri;
  const active = vscode.window.activeTextEditor;
  if (uri instanceof vscode.Uri) {
    const key = uri.toString();
    // With the same file in two panes, the focused one is the one that was clicked.
    if (active && active.document.uri.toString() === key) {
      return active;
    }
    const match = vscode.window.visibleTextEditors.find((e) => e.document.uri.toString() === key);
    if (match) {
      return match;
    }
  }
  if (active && (active.document.uri.scheme === 'file' || active.document.uri.scheme === GIT_READONLY_SCHEME)) {
    return active;
  }
  return (
    vscode.window.visibleTextEditors.find((e) => annotated.has(e.document.uri.toString())) ??
    vscode.window.visibleTextEditors.find((e) => e.document.uri.scheme === 'file') ??
    active
  );
}

/** A side of a commit diff: blame the file as it was at that commit. */
async function annotateRevision(editor: vscode.TextEditor, quiet = false): Promise<void> {
  const query = new URLSearchParams(editor.document.uri.query);
  const repoRoot = query.get('repo');
  const revision = query.get('rev');
  const relPath = query.get('path');
  if (!repoRoot || !revision || !relPath || /^0+$/.test(query.get('oid') ?? '0')) {
    if (!quiet) {
      void vscode.window.showInformationMessage('GitRabby: there is no file version to annotate on this side.');
    }
    return;
  }
  try {
    render(editor, await blameAtRevision(repoRoot, revision, relPath.replace(/^\/+/, '')), repoRoot);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    void vscode.window.showWarningMessage(`GitRabby: cannot annotate this file. ${message}`);
  }
}

/** The other visible side when `editor` is one half of a diff. */
function otherDiffSide(editor: vscode.TextEditor): vscode.TextEditor | undefined {
  const key = editor.document.uri.toString();
  for (const group of vscode.window.tabGroups.all) {
    for (const tab of group.tabs) {
      const input = tab.input;
      if (!(input instanceof vscode.TabInputTextDiff)) {
        continue;
      }
      const sides = [input.original.toString(), input.modified.toString()];
      if (!sides.includes(key)) {
        continue;
      }
      const otherKey = sides[0] === key ? sides[1] : sides[0];
      return vscode.window.visibleTextEditors.find((e) => e.document.uri.toString() === otherKey);
    }
  }
  return undefined;
}

/** Annotates the editor and, in a diff, its other side too so both can be compared. */
async function annotateWithPartner(editor: vscode.TextEditor | undefined): Promise<void> {
  await annotate(editor);
  const partner = editor && otherDiffSide(editor);
  if (partner && !decorated.has(partner)) {
    await annotate(partner, true);
  }
}

async function annotate(editor: vscode.TextEditor | undefined, quiet = false): Promise<void> {
  if (editor?.document.uri.scheme === GIT_READONLY_SCHEME) {
    await annotateRevision(editor, quiet);
    return;
  }
  if (!editor || editor.document.uri.scheme !== 'file') {
    void vscode.window.showInformationMessage('GitRabby: open a file on disk to annotate it.');
    return;
  }
  try {
    const doc = editor.document;
    const repoRoot = await getRepoRoot(path.dirname(doc.uri.fsPath));
    render(editor, await blameFile(doc.uri.fsPath, doc.isDirty ? doc.getText() : undefined), repoRoot);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    void vscode.window.showWarningMessage(`GitRabby: cannot annotate this file. ${message}`);
  }
}

function close(editor: vscode.TextEditor): void {
  clear(editor.document.uri.toString());
  const partner = otherDiffSide(editor);
  if (partner) {
    clear(partner.document.uri.toString());
  }
  updateContext();
}

async function showCommit(oidArg?: unknown, rootArg?: unknown): Promise<void> {
  let oid = typeof oidArg === 'string' ? oidArg : undefined;
  let repoRoot = typeof rootArg === 'string' ? rootArg : undefined;
  // The editor context menu passes the file URI as the first argument; only the
  // hover link passes a commit id and repository root.
  if (!oid || !repoRoot) {
    // From the menu: use the commit of the line under the cursor. In a diff the
    // active editor can be the plain side, so fall back to any annotated editor.
    const candidates = [vscode.window.activeTextEditor, ...vscode.window.visibleTextEditors].filter(
      (e): e is vscode.TextEditor => !!e && cache.has(e.document.uri.toString()),
    );
    const editor = candidates[0];
    const entry = editor && cache.get(editor.document.uri.toString());
    const line = entry?.lines.find((l) => l.line === editor!.selection.active.line);
    if (!editor || !entry || !line) {
      void vscode.window.showInformationMessage('GitRabby: place the cursor on an annotated line first.');
      return;
    }
    if (line.uncommitted) {
      void vscode.window.showInformationMessage('GitRabby: this line is not committed yet.');
      return;
    }
    oid = line.oid;
    repoRoot = entry.repoRoot;
  }
  try {
    await revealCommitInLog(oid, repoRoot);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    void vscode.window.showWarningMessage(`GitRabby: cannot show the commit in the Log. ${message}`);
  }
}

export function registerBlame(context: vscode.ExtensionContext): void {
  context.subscriptions.push(
    vscode.commands.registerCommand(SHOW_COMMAND, showCommit),
    // Both menu items are always shown and act on the editor that was right-clicked, so
    // they cannot depend on a context key: it follows the focused editor and with
    // several editors open it can still describe the previous one when the menu opens.
    vscode.commands.registerCommand('gitrabby.annotateBlame', (arg?: unknown) => annotateWithPartner(targetEditor(arg))),
    vscode.commands.registerCommand('gitrabby.closeBlame', (uri?: unknown) => {
      const editor = targetEditor(uri);
      if (editor) {
        close(editor);
      }
    }),
    vscode.window.onDidChangeActiveTextEditor(updateContext),
    // A file that was replaced by another tab (e.g. a commit diff) comes back as a
    // new editor instance without decorations, so annotate it again.
    vscode.window.onDidChangeVisibleTextEditors((editors) => {
      editors
        .filter((e) => annotated.has(e.document.uri.toString()) && !decorated.has(e))
        .forEach((e) => void annotate(e));
    }),
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('editor.lineHeight') || e.affectsConfiguration('editor.fontSize')) {
        vscode.window.visibleTextEditors
          .filter((editor) => annotated.has(editor.document.uri.toString()))
          .forEach((editor) => void annotate(editor));
      }
    }),
    // Saved text can change who owns which line, so refresh open annotations.
    vscode.workspace.onDidSaveTextDocument((doc) => {
      const editor = vscode.window.visibleTextEditors.find((e) => e.document === doc);
      if (editor && annotated.has(doc.uri.toString())) {
        void annotate(editor);
      }
    }),
    { dispose: () => Array.from(annotated.keys()).forEach(clear) },
  );
  updateContext();
}
