import * as assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import * as vm from 'node:vm';
import { createNonce, renderWebviewHtml } from '../webview/webviewHtml';

describe('webviewHtml', () => {
  it('renders strict CSP, nonce, required panes, and valid embedded JS', () => {
    const nonce = createNonce();
    assert.equal(nonce.length, 32);

    const html = renderWebviewHtml('https://vscode-resource.example', nonce);
    assert.ok(html.includes(`script-src 'nonce-${nonce}'`));
    assert.ok(html.includes("default-src 'none'"));
    assert.ok(html.includes('id="refsTree"'));
    assert.ok(html.includes('id="logList"'));
    assert.ok(html.includes('id="detailsHeader"'));
    assert.ok(html.includes('id="filesList"'));
    assert.ok(html.includes('id="viewTreeBtn"'));
    assert.ok(html.includes('id="viewFlatBtn"'));
    assert.ok(html.includes('id="commitContextMenu"'));
    assert.ok(html.includes('id="resetModal"'));
    assert.ok(html.includes('id="squashModal"'));
    assert.ok(html.includes('id="revertModal"'));
    assert.ok(html.includes('id="dropModal"'));
    assert.ok(html.includes('id="ctxDropBtn"'));
    assert.ok(html.includes('id="rebaseBanner"'));
    assert.ok(html.includes('id="revertBanner"'));
    assert.ok(html.indexOf('id="filesList"') < html.indexOf('id="detailsHeader"'));
    assert.ok(html.includes('id="branchFilterBtn"'));
    assert.ok(html.includes('id="branchDropdown"'));
    assert.ok(html.includes('id="authorFilterBtn"'));
    assert.ok(html.includes('id="authorDropdown"'));
    assert.ok(html.includes('display:block;flex-shrink:0'));

    const match = html.match(new RegExp(`<script nonce="${nonce}">([\\s\\S]*?)</script>`));
    assert.ok(match, 'Expected embedded script block with matching nonce');
    // The Commit tab is embedded in the same page, and ids must stay unique.
    assert.ok(html.includes('id="commitTab"'));
    assert.ok(html.includes('id="c-commitBtn"'));
    const ids = Array.from(html.split('<script')[0].matchAll(/ id="([^"]+)"/g), (m) => m[1]);
    assert.deepEqual(ids.filter((id, i) => ids.indexOf(id) !== i), []);
    // Verify embedded JS parses with zero syntax errors
    new vm.Script(match[1]);
  });
});
