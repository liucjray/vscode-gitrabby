import * as vscode from 'vscode';
import { Direction, reachedEnd } from './diffSteps';
import { GIT_READONLY_SCHEME } from './providers/readonlyUri';

type FileStepper = (direction: Direction) => void;

let stepFile: FileStepper | null = null;

/** The file list that opened the current diff; it knows which file comes next. */
export function setFileStepper(stepper: FileStepper | null): void {
  stepFile = stepper;
}

function activeDiff(): vscode.TabInputTextDiff | null {
  const input = vscode.window.tabGroups.activeTabGroup.activeTab?.input;
  if (input instanceof vscode.TabInputTextDiff && input.original.scheme === GIT_READONLY_SCHEME) {
    return input;
  }
  return null;
}

const changeCommand = (direction: Direction) =>
  direction === 1
    ? 'workbench.action.compareEditor.nextChange'
    : 'workbench.action.compareEditor.previousChange';

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Set while F7 / Shift+F7 is switching files. */
let pendingJump: Direction | null = null;

const modifiedEditor = (diff: vscode.TabInputTextDiff) =>
  vscode.window.visibleTextEditors.find(
    (e) => e.document.uri.toString() === diff.modified.toString(),
  );

/**
 * Call after opening a diff. When F7 switched files, lands on the first change
 * (Shift+F7: the last) by wrapping around from the opposite end of the file.
 */
export async function diffOpened(): Promise<void> {
  const direction = pendingJump;
  pendingJump = null;
  const diff = activeDiff();
  if (!direction || !diff) {
    return;
  }
  // The diff may still be computing, in which case the command does nothing.
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const editor = modifiedEditor(diff);
    if (editor) {
      const line = direction === 1 ? editor.document.lineCount - 1 : 0;
      editor.selection = new vscode.Selection(line, 0, line, 0);
      await vscode.commands.executeCommand(changeCommand(direction));
      await pause(50);
      if (editor.selection.active.line !== line) {
        return;
      }
    }
    await pause(50);
  }
}

async function step(direction: Direction): Promise<void> {
  const diff = activeDiff();
  if (!diff) {
    return;
  }
  const before = modifiedEditor(diff)?.selection.active.line;
  await vscode.commands.executeCommand(changeCommand(direction));
  // Give the selection change time to reach the extension host.
  await pause(50);
  const after = modifiedEditor(diff)?.selection.active.line;
  if (before !== undefined && after !== undefined && reachedEnd(direction, before, after)) {
    pendingJump = direction;
    stepFile?.(direction);
  }
}

export function registerDiffNavigation(context: vscode.ExtensionContext): void {
  // Scopes the Esc / F7 keybindings to diffs opened by GitRabby.
  const update = () =>
    void vscode.commands.executeCommand('setContext', 'gitrabby.diffActive', activeDiff() !== null);
  update();
  context.subscriptions.push(
    vscode.window.tabGroups.onDidChangeTabs(update),
    vscode.window.tabGroups.onDidChangeTabGroups(update),
    vscode.commands.registerCommand('gitrabby.nextChange', () => step(1)),
    vscode.commands.registerCommand('gitrabby.previousChange', () => step(-1)),
    vscode.commands.registerCommand('gitrabby.closeDiff', () =>
      vscode.commands.executeCommand('workbench.action.closeActiveEditor'),
    ),
  );
}
