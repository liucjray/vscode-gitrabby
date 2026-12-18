import * as assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, it } from 'node:test';
import {
  GIT_READONLY_SCHEME,
  resolveChangeToWorkingTree,
  resolveReadonlyUriToWorkingTree,
} from '../providers/readonlyUri';
import { createNonce, renderWebviewHtml } from '../webview/webviewHtml';

describe('F4 Jump to Source', () => {
  it('resolves gitrabby-readonly URI query params to working-tree path', () => {
    const repoRoot = '/workspace/my-repo';
    const query = new URLSearchParams({
      repo: repoRoot,
      oid: 'abc1234',
      mode: '100644',
      path: 'src/webview/webviewHtml.ts',
    }).toString();

    const target = resolveReadonlyUriToWorkingTree({
      scheme: GIT_READONLY_SCHEME,
      query,
      path: '/src/webview/webviewHtml.ts',
    });

    assert.deepEqual(target, {
      repoRoot,
      relPath: 'src/webview/webviewHtml.ts',
      absPath: path.resolve(repoRoot, 'src/webview/webviewHtml.ts'),
    });

    assert.equal(
      resolveReadonlyUriToWorkingTree({
        scheme: 'file',
        query,
        path: '/src/webview/webviewHtml.ts',
      }),
      null,
    );
  });

  it('resolves FileChange (modified, renamed, deleted) to working-tree path', () => {
    const repoRoot = '/workspace/my-repo';

    const renamed = resolveChangeToWorkingTree(repoRoot, {
      newPath: 'src/newName.ts',
      oldPath: 'src/oldName.ts',
      displayPath: 'src/newName.ts',
    });
    assert.equal(renamed?.relPath, 'src/newName.ts');
    assert.equal(renamed?.absPath, path.resolve(repoRoot, 'src/newName.ts'));

    const deleted = resolveChangeToWorkingTree(repoRoot, {
      newPath: null,
      oldPath: 'src/removed.ts',
      displayPath: 'src/removed.ts',
    });
    assert.equal(deleted?.relPath, 'src/removed.ts');
    assert.equal(deleted?.absPath, path.resolve(repoRoot, 'src/removed.ts'));
  });

  it('wires openSourceFile and F4 in webviewHtml and gitrabby.jumpToSource in package.json', () => {
    const html = renderWebviewHtml('https://vscode-resource.example', createNonce());
    assert.ok(html.includes('id="fileContextMenu"'));
    assert.ok(html.includes("type: 'openSourceFile'"));
    assert.ok(html.includes("event.key === 'F4'"));

    const pkgPath = path.resolve(__dirname, '..', '..', 'package.json');
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    const cmd = pkg.contributes.commands.find((c: { command: string }) => c.command === 'gitrabby.jumpToSource');
    assert.ok(cmd, 'Expected gitrabby.jumpToSource command in package.json');
    const kb = pkg.contributes.keybindings.find((k: { command: string }) => k.command === 'gitrabby.jumpToSource');
    assert.ok(kb, 'Expected gitrabby.jumpToSource keybinding in package.json');
    assert.equal(kb.key, 'f4');
    assert.equal(kb.when, 'resourceScheme == gitrabby-readonly');
  });
});
