import * as fs from 'node:fs';
import * as vscode from 'vscode';
import { loadBlob } from '../git/diffService';
import { FileChange } from '../git/types';
import { GIT_READONLY_SCHEME, resolveChangeToWorkingTree } from './readonlyUri';

export { GIT_READONLY_SCHEME };

export interface ReadonlyUriParams {
  repoRoot: string;
  oid: string;
  mode: string;
  filePath: string;
  revision?: string;
}

export function buildReadonlyUri(params: ReadonlyUriParams): vscode.Uri {
  const cleanPath = params.filePath.replace(/^\/+/, '');
  const query = new URLSearchParams({
    repo: params.repoRoot,
    oid: params.oid,
    mode: params.mode,
    path: params.filePath,
  });
  if (params.revision) {
    query.set('rev', params.revision);
  }
  return vscode.Uri.from({
    scheme: GIT_READONLY_SCHEME,
    path: `/${cleanPath}`,
    query: query.toString(),
  });
}

export class GitReadonlyContentProvider implements vscode.TextDocumentContentProvider {
  private readonly _onDidChange = new vscode.EventEmitter<vscode.Uri>();
  public readonly onDidChange = this._onDidChange.event;

  public async provideTextDocumentContent(uri: vscode.Uri): Promise<string> {
    const query = new URLSearchParams(uri.query);
    const repoRoot = query.get('repo') ?? '';
    const oid = query.get('oid') ?? '';
    const mode = query.get('mode') ?? '000000';
    const filePath = query.get('path') ?? uri.path.replace(/^\/+/, '');
    const revision = query.get('rev') ?? undefined;

    if (!repoRoot || mode === '000000' || /^0+$/.test(oid)) {
      return '';
    }

    try {
      const blob = await loadBlob(repoRoot, oid, mode, filePath, revision);
      if (blob.isTooLarge) {
        return `[GitRabby] Preview unavailable: file exceeds 1 MiB (${blob.size.toLocaleString()} bytes).\n`;
      }
      if (blob.isBinary) {
        return `[GitRabby] Binary file (${blob.size.toLocaleString()} bytes) — text diff unavailable.\n`;
      }
      return blob.buffer.toString('utf8');
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return `[GitRabby] Unable to load file blob (${oid.slice(0, 7)}): ${message}\n`;
    }
  }

  public dispose(): void {
    this._onDidChange.dispose();
  }
}

export async function openCommitFileDiff(
  repoRoot: string,
  commitOid: string,
  parentOid: string | undefined,
  change: FileChange,
): Promise<void> {
  const leftPath = change.oldPath ?? change.newPath ?? change.displayPath;
  const rightPath = change.newPath ?? change.oldPath ?? change.displayPath;

  const leftUri = buildReadonlyUri({
    repoRoot,
    oid: change.oldOid,
    mode: change.oldMode,
    filePath: leftPath,
    revision: parentOid,
  });

  const rightUri = buildReadonlyUri({
    repoRoot,
    oid: change.newOid,
    mode: change.newMode,
    filePath: rightPath,
    revision: commitOid,
  });

  const shortCommit = commitOid.slice(0, 7);
  const shortParent = parentOid ? parentOid.slice(0, 7) : 'empty';
  const title =
    change.oldPath && change.newPath && change.oldPath !== change.newPath
      ? `${change.oldPath} → ${change.newPath} (${shortParent} ↔ ${shortCommit})`
      : `${rightPath} (${shortParent} ↔ ${shortCommit})`;

  await vscode.commands.executeCommand('vscode.diff', leftUri, rightUri, title);
}

export async function openLocalFileDiff(
  repoRoot: string,
  commitOid: string,
  change: FileChange,
): Promise<void> {
  const leftPath = change.oldPath ?? change.newPath ?? change.displayPath;
  const rightPath = change.newPath ?? change.oldPath ?? change.displayPath;

  const leftUri = buildReadonlyUri({
    repoRoot,
    oid: change.oldOid,
    mode: change.oldMode,
    filePath: leftPath,
    revision: commitOid,
  });

  // The right side is the real file so it stays editable. Deleted files and
  // submodules have no file to open, so they use the read-only document.
  const target = resolveChangeToWorkingTree(repoRoot, change);
  const rightUri =
    target && change.status !== 'D' && change.newMode !== '160000'
      ? vscode.Uri.file(target.absPath)
      : buildReadonlyUri({
          repoRoot,
          oid: change.newOid,
          mode: change.newMode,
          filePath: rightPath,
        });

  await vscode.commands.executeCommand(
    'vscode.diff',
    leftUri,
    rightUri,
    `${rightPath} (${commitOid.slice(0, 7)} ↔ Local)`,
  );
}

export async function openWorkingTreeFile(repoRoot: string, relPath: string): Promise<void> {
  const target = resolveChangeToWorkingTree(repoRoot, {
    newPath: relPath,
    oldPath: relPath,
    displayPath: relPath,
  });
  if (!target) {
    return;
  }
  if (!fs.existsSync(target.absPath)) {
    void vscode.window.showInformationMessage(`File not found in working tree: ${target.relPath}`);
    return;
  }
  await vscode.window.showTextDocument(vscode.Uri.file(target.absPath), { preview: false });
}
