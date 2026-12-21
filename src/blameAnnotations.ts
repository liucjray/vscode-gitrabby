import * as path from 'node:path';
import * as vscode from 'vscode';
import { formatDate, heatColor, heatPositions, label, lineHeightPx } from './blameFormat';
import { blameFile, BlameLine } from './git/blameService';
import { getRepoRoot } from './git/gitRunner';
import { revealCommitInLog } from './webview/gitLogController';

const ACTIVE_KEY = 'gitrabby.blameActive';
const SHOW_COMMAND = 'gitrabby.showCommitInLog';

/** Decoration types per annotated editor, so closing is just disposing them. */
const annotated = new Map<string, vscode.TextEditorDecorationType[]>();
const cache = new Map<string, { lines: BlameLine[]; repoRoot: string }>();

function clear(key: string): void {
  annotated.get(key)?.forEach((type) => type.dispose());
  annotated.delete(key);
  cache.delete(key);
}

function updateContext(): void {
  const editor = vscode.window.activeTextEditor;
  const active = !!editor && annotated.has(editor.document.uri.toString());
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
    editor.setDecorations(
      type,
      group
        .filter((l) => l.line < editor.document.lineCount)
        .map((l) => ({ range: new vscode.Range(l.line, 0, l.line, 0), hoverMessage: message })),
    );
  }
  annotated.set(key, types);
  cache.set(key, { lines, repoRoot });
  updateContext();
}

async function annotate(editor: vscode.TextEditor | undefined): Promise<void> {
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

async function showCommit(oid?: string, repoRoot?: string): Promise<void> {
  if (!oid || !repoRoot) {
    // From the menu: use the commit of the line under the cursor.
    const editor = vscode.window.activeTextEditor;
    const entry = editor && cache.get(editor.document.uri.toString());
    const line = entry?.lines.find((l) => l.line === editor!.selection.active.line);
    if (!entry || !line) {
      return;
    }
    oid = line.oid;
    repoRoot = entry.repoRoot;
    if (line.uncommitted) {
      void vscode.window.showInformationMessage('GitRabby: this line is not committed yet.');
      return;
    }
  }
  await revealCommitInLog(oid, repoRoot);
}

export function registerBlame(context: vscode.ExtensionContext): void {
  context.subscriptions.push(
    vscode.commands.registerCommand(SHOW_COMMAND, showCommit),
    vscode.commands.registerCommand('gitrabby.annotateBlame', () => annotate(vscode.window.activeTextEditor)),
    vscode.commands.registerCommand('gitrabby.closeBlame', () => {
      const editor = vscode.window.activeTextEditor;
      if (editor) {
        clear(editor.document.uri.toString());
        updateContext();
      }
    }),
    vscode.window.onDidChangeActiveTextEditor(updateContext),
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
    vscode.workspace.onDidCloseTextDocument((doc) => clear(doc.uri.toString())),
    { dispose: () => Array.from(annotated.keys()).forEach(clear) },
  );
  updateContext();
}
