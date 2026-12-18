export function createNonce(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let nonce = '';
  for (let i = 0; i < 32; i += 1) {
    nonce += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return nonce;
}

export function renderWebviewHtml(cspSource: string, nonce: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${cspSource} 'unsafe-inline'; script-src 'nonce-${nonce}'; img-src ${cspSource} data:;" />
  <title>Git Log</title>
  <style>
    :root {
      --bg: var(--vscode-editor-background, #1e1f22);
      --bg-sidebar: var(--vscode-sideBar-background, #26282e);
      --bg-header: var(--vscode-editorGroupHeader-tabsBackground, #2b2d30);
      --bg-hover: var(--vscode-list-hoverBackground, #2e3239);
      --bg-selected: var(--vscode-list-activeSelectionBackground, #2e436e);
      --fg-selected: var(--vscode-list-activeSelectionForeground, #ffffff);
      --fg: var(--vscode-foreground, #dfe1e5);
      --fg-muted: var(--vscode-descriptionForeground, #8c919b);
      --border: var(--vscode-panel-border, #393b40);
      --input-bg: var(--vscode-input-background, #1e1f22);
      --input-fg: var(--vscode-input-foreground, #dfe1e5);
      --input-border: var(--vscode-input-border, #43454a);
      --focus-border: var(--vscode-focusBorder, #3574f0);
      --badge-bg: var(--vscode-badge-background, #393b40);
      --badge-fg: var(--vscode-badge-foreground, #dfe1e5);
      --btn-bg: var(--vscode-button-secondaryBackground, #393b40);
      --btn-fg: var(--vscode-button-secondaryForeground, #dfe1e5);
      --btn-hover: var(--vscode-button-secondaryHoverBackground, #494c52);
      --row-height: 24px;
    }

    * {
      box-sizing: border-box;
    }

    html, body {
      margin: 0;
      padding: 0;
      width: 100%;
      height: 100%;
      overflow: hidden;
      background: var(--bg);
      color: var(--fg);
      font-family: var(--vscode-font-family, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif);
      font-size: 12px;
      line-height: 1.4;
      user-select: none;
    }

    .app {
      display: flex;
      flex-direction: column;
      width: 100%;
      height: 100%;
    }

    /* Top Filter Toolbar */
    .toolbar {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 5px 8px;
      background: var(--bg-header);
      border-bottom: 1px solid var(--border);
      flex-shrink: 0;
      flex-wrap: wrap;
    }

    .toolbar-input, .toolbar-select {
      height: 24px;
      padding: 0 8px;
      background: var(--input-bg);
      color: var(--input-fg);
      border: 1px solid var(--input-border);
      border-radius: 3px;
      font-size: 12px;
      outline: none;
    }

    .toolbar-input:focus, .toolbar-select:focus {
      border-color: var(--focus-border);
    }

    .search-input {
      flex: 1 1 200px;
      min-width: 140px;
    }

    .author-input {
      width: 140px;
    }

    .ref-pill {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      height: 24px;
      padding: 0 8px;
      background: var(--bg-selected);
      color: var(--fg-selected);
      border-radius: 3px;
      font-size: 11px;
      font-weight: 500;
      max-width: 180px;
    }

    .ref-pill.hidden {
      display: none;
    }

    .ref-pill-label {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .ref-pill-clear {
      cursor: pointer;
      border: none;
      background: transparent;
      color: inherit;
      padding: 0 2px;
      font-size: 13px;
      line-height: 1;
      opacity: 0.85;
    }

    .ref-pill-clear:hover {
      opacity: 1;
    }

    .btn {
      height: 24px;
      padding: 0 9px;
      background: var(--btn-bg);
      color: var(--btn-fg);
      border: 1px solid var(--input-border);
      border-radius: 3px;
      font-size: 12px;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }

    .btn:hover {
      background: var(--btn-hover);
    }

    .btn.active {
      background: var(--bg-selected);
      color: var(--fg-selected);
      border-color: var(--focus-border);
    }

    .error-banner {
      display: none;
      padding: 4px 10px;
      background: var(--vscode-inputValidation-errorBackground, #5a1d1d);
      color: var(--vscode-inputValidation-errorForeground, #ffffff);
      border-bottom: 1px solid var(--vscode-inputValidation-errorBorder, #be1100);
      font-size: 12px;
      flex-shrink: 0;
    }

    .error-banner.visible {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    /* 3-Pane Split Workspace */
    .workspace {
      display: flex;
      flex: 1;
      min-height: 0;
      overflow: hidden;
    }

    .pane {
      display: flex;
      flex-direction: column;
      min-height: 0;
      overflow: hidden;
    }

    .pane-left {
      width: 220px;
      min-width: 140px;
      background: var(--bg-sidebar);
      flex-shrink: 0;
    }

    .pane-center {
      flex: 1 1 auto;
      min-width: 260px;
      background: var(--bg);
    }

    .pane-right {
      width: 340px;
      min-width: 220px;
      background: var(--bg-sidebar);
      flex-shrink: 0;
    }

    .splitter {
      width: 4px;
      background: var(--border);
      cursor: col-resize;
      flex-shrink: 0;
      transition: background 0.1s;
    }

    .splitter:hover, .splitter.dragging {
      background: var(--focus-border);
    }

    /* Left Pane: Branches & Refs Tree */
    .refs-header {
      padding: 5px 8px;
      border-bottom: 1px solid var(--border);
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .refs-search {
      width: 100%;
      height: 22px;
      padding: 0 6px;
      background: var(--input-bg);
      color: var(--input-fg);
      border: 1px solid var(--input-border);
      border-radius: 3px;
      font-size: 11px;
      outline: none;
    }

    .refs-search:focus {
      border-color: var(--focus-border);
    }

    .refs-tree {
      flex: 1;
      overflow-y: auto;
      padding: 4px 0;
    }

    .ref-all-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 3px 10px;
      cursor: pointer;
      font-weight: 500;
    }

    .ref-all-item:hover {
      background: var(--bg-hover);
    }

    .ref-all-item.selected {
      background: var(--bg-selected);
      color: var(--fg-selected);
    }

    .ref-group-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 4px 8px;
      cursor: pointer;
      font-size: 11px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--fg-muted);
    }

    .ref-group-header:hover {
      background: var(--bg-hover);
      color: var(--fg);
    }

    .ref-group-title {
      display: flex;
      align-items: center;
      gap: 4px;
    }

    .ref-count {
      background: var(--badge-bg);
      color: var(--badge-fg);
      border-radius: 8px;
      padding: 0 6px;
      font-size: 10px;
      line-height: 16px;
    }

    .ref-item {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 2px 10px 2px 20px;
      cursor: pointer;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      height: 22px;
    }

    .ref-item:hover {
      background: var(--bg-hover);
    }

    .ref-item.selected {
      background: var(--bg-selected);
      color: var(--fg-selected);
    }

    .ref-item-name {
      overflow: hidden;
      text-overflow: ellipsis;
      flex: 1;
    }

    .ref-head-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: #4ec9b0;
      flex-shrink: 0;
    }

    /* Center Pane: Commit Graph & Table */
    .log-header {
      display: flex;
      align-items: center;
      height: 24px;
      padding: 0 8px;
      background: var(--bg-header);
      border-bottom: 1px solid var(--border);
      font-size: 11px;
      font-weight: 600;
      color: var(--fg-muted);
      flex-shrink: 0;
    }

    .log-list {
      flex: 1;
      overflow-y: auto;
      overflow-x: hidden;
      outline: none;
    }

    .commit-row {
      display: flex;
      align-items: center;
      height: var(--row-height);
      padding: 0 8px 0 4px;
      cursor: pointer;
      border-bottom: 1px solid transparent;
    }

    .commit-row:hover {
      background: var(--bg-hover);
    }

    .commit-row.selected {
      background: var(--bg-selected);
      color: var(--fg-selected);
    }

    .commit-row.selected .commit-author,
    .commit-row.selected .commit-date,
    .commit-row.selected .commit-hash {
      color: var(--fg-selected);
      opacity: 0.9;
    }

    .col-graph {
      flex-shrink: 0;
      height: var(--row-height);
      display: flex;
      align-items: center;
      overflow: hidden;
    }

    .col-subject {
      flex: 1 1 auto;
      min-width: 120px;
      display: flex;
      align-items: center;
      gap: 5px;
      overflow: hidden;
      padding-right: 8px;
    }

    .col-author {
      width: 130px;
      flex-shrink: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      padding-right: 8px;
      color: var(--fg-muted);
    }

    .col-date {
      width: 84px;
      flex-shrink: 0;
      white-space: nowrap;
      padding-right: 8px;
      color: var(--fg-muted);
      font-variant-numeric: tabular-nums;
    }

    .col-hash {
      width: 64px;
      flex-shrink: 0;
      font-family: var(--vscode-editor-font-family, monospace);
      font-size: 11px;
      color: var(--fg-muted);
      text-align: right;
    }

    .commit-subject-text {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .badge {
      display: inline-flex;
      align-items: center;
      height: 16px;
      padding: 0 5px;
      border-radius: 3px;
      font-size: 10px;
      font-weight: 600;
      white-space: nowrap;
      flex-shrink: 0;
      border: 1px solid transparent;
    }

    .badge-head {
      background: rgba(78, 201, 176, 0.2);
      color: #4ec9b0;
      border-color: rgba(78, 201, 176, 0.45);
    }

    .badge-local {
      background: rgba(53, 116, 240, 0.2);
      color: #6ea8fe;
      border-color: rgba(53, 116, 240, 0.45);
    }

    .badge-remote {
      background: rgba(168, 130, 255, 0.18);
      color: #c29ffa;
      border-color: rgba(168, 130, 255, 0.4);
    }

    .badge-tag {
      background: rgba(229, 192, 123, 0.18);
      color: #e5c07b;
      border-color: rgba(229, 192, 123, 0.4);
    }

    .log-footer {
      padding: 4px 10px;
      font-size: 11px;
      color: var(--fg-muted);
      border-top: 1px solid var(--border);
      background: var(--bg-header);
      flex-shrink: 0;
    }

    /* Right Pane: Commit Details & Changed Files */
    .details-header {
      padding: 10px;
      border-bottom: 1px solid var(--border);
      user-select: text;
      flex-shrink: 0;
      max-height: 44%;
      overflow-y: auto;
    }

    .details-subject {
      font-size: 13px;
      font-weight: 600;
      margin-bottom: 6px;
      word-break: break-word;
    }

    .details-body {
      font-family: var(--vscode-editor-font-family, monospace);
      font-size: 11px;
      white-space: pre-wrap;
      color: var(--fg-muted);
      margin: 6px 0;
      padding: 6px;
      background: var(--bg);
      border: 1px solid var(--border);
      border-radius: 3px;
    }

    .details-meta {
      display: grid;
      grid-template-columns: 64px 1fr;
      gap: 3px 8px;
      font-size: 11px;
      color: var(--fg-muted);
    }

    .details-meta-value {
      color: var(--fg);
      word-break: break-all;
      font-family: var(--vscode-editor-font-family, monospace);
    }

    .parent-compare {
      margin-top: 8px;
      padding-top: 8px;
      border-top: 1px solid var(--border);
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 11px;
    }

    .files-toolbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 4px 8px;
      background: var(--bg-header);
      border-bottom: 1px solid var(--border);
      font-size: 11px;
      font-weight: 600;
      color: var(--fg-muted);
      flex-shrink: 0;
    }

    .files-toggle {
      display: inline-flex;
      gap: 2px;
    }

    .files-toggle .btn {
      height: 20px;
      padding: 0 6px;
      font-size: 11px;
    }

    .files-list {
      flex: 1;
      overflow-y: auto;
      padding: 4px 0;
    }

    .file-row, .folder-row {
      display: flex;
      align-items: center;
      gap: 6px;
      height: 22px;
      padding: 0 8px;
      cursor: pointer;
      white-space: nowrap;
      overflow: hidden;
    }

    .file-row:hover, .folder-row:hover {
      background: var(--bg-hover);
    }

    .file-status {
      width: 14px;
      text-align: center;
      font-family: var(--vscode-editor-font-family, monospace);
      font-size: 11px;
      font-weight: 700;
      flex-shrink: 0;
    }

    .status-A { color: #73c991; }
    .status-M { color: #6897bb; }
    .status-D { color: #f14c4c; }
    .status-R, .status-C { color: #cca700; }
    .status-T, .status-U { color: #c586c0; }

    .file-name {
      overflow: hidden;
      text-overflow: ellipsis;
      flex: 1;
    }

    .file-dir {
      color: var(--fg-muted);
      font-size: 11px;
      overflow: hidden;
      text-overflow: ellipsis;
      flex-shrink: 1;
    }

    .empty-state {
      padding: 16px;
      color: var(--fg-muted);
      text-align: center;
      font-size: 12px;
    }
  </style>
</head>
<body>
  <div class="app">
    <header class="toolbar">
      <select id="repoSelect" class="toolbar-select" title="Repository" style="display: none;"></select>
      <input id="searchInput" class="toolbar-input search-input" type="search" placeholder="Search subject, hash, author, ref..." />
      <div id="refFilterPill" class="ref-pill hidden" title="Active branch/ref filter">
        <span id="refFilterLabel" class="ref-pill-label"></span>
        <button id="clearRefFilterBtn" class="ref-pill-clear" type="button" title="Clear branch filter">&times;</button>
      </div>
      <input id="authorInput" class="toolbar-input author-input" type="search" placeholder="Author..." />
      <button id="refreshBtn" class="btn" type="button" title="Refresh Git Log">Refresh</button>
    </header>

    <div id="errorBanner" class="error-banner" role="alert">
      <span id="errorText"></span>
      <button id="dismissErrorBtn" class="btn" type="button">Dismiss</button>
    </div>

    <main class="workspace">
      <aside id="leftPane" class="pane pane-left">
        <div class="refs-header">
          <input id="refsSearchInput" class="refs-search" type="search" placeholder="Filter branches & tags..." />
        </div>
        <div id="refsTree" class="refs-tree"></div>
      </aside>

      <div id="splitterLeft" class="splitter" data-splitter="left"></div>

      <section id="centerPane" class="pane pane-center">
        <div class="log-header">
          <div id="graphHeaderCol" style="width: 48px; flex-shrink: 0;">Graph</div>
          <div style="flex: 1;">Commit</div>
          <div style="width: 130px; flex-shrink: 0;">Author</div>
          <div style="width: 84px; flex-shrink: 0;">Date</div>
          <div style="width: 64px; flex-shrink: 0; text-align: right;">Hash</div>
        </div>
        <div id="logList" class="log-list" tabindex="0" role="listbox" aria-label="Commit history"></div>
        <div id="logFooter" class="log-footer" style="display: none;"></div>
      </section>

      <div id="splitterRight" class="splitter" data-splitter="right"></div>

      <aside id="rightPane" class="pane pane-right">
        <div id="detailsHeader" class="details-header">
          <div class="empty-state">Select a commit to inspect details and changed files.</div>
        </div>
        <div class="files-toolbar">
          <span id="filesCountLabel">Changed Files</span>
          <div class="files-toggle">
            <button id="viewTreeBtn" class="btn active" type="button" title="Folder tree view">Tree</button>
            <button id="viewFlatBtn" class="btn" type="button" title="Flat list view">Flat</button>
          </div>
        </div>
        <div id="filesList" class="files-list"></div>
      </aside>
    </main>
  </div>

  <script nonce="${nonce}">
    (function () {
      const vscode = typeof acquireVsCodeApi === 'function'
        ? acquireVsCodeApi()
        : { postMessage: function () {} };

      const LANE_COLORS = [
        '#4ea1ff', '#4ec9b0', '#e5c07b', '#c678dd',
        '#e06c75', '#98c379', '#56b6c2', '#d19a66'
      ];
      const LANE_WIDTH = 14;
      const ROW_HEIGHT = 24;

      const state = {
        repos: [],
        activeRepoId: null,
        refsSnapshot: null,
        refsSearch: '',
        collapsedGroups: { remote: false, tag: false, local: false, head: false },
        commits: [],
        layout: [],
        limited: false,
        selectedOid: null,
        selectedCommitIndex: -1,
        filter: { search: '', ref: '', author: '' },
        details: null,
        changes: [],
        activeParentOid: undefined,
        filesViewMode: 'tree',
        collapsedDirs: {}
      };

      const el = {
        repoSelect: document.getElementById('repoSelect'),
        searchInput: document.getElementById('searchInput'),
        authorInput: document.getElementById('authorInput'),
        refFilterPill: document.getElementById('refFilterPill'),
        refFilterLabel: document.getElementById('refFilterLabel'),
        clearRefFilterBtn: document.getElementById('clearRefFilterBtn'),
        refreshBtn: document.getElementById('refreshBtn'),
        errorBanner: document.getElementById('errorBanner'),
        errorText: document.getElementById('errorText'),
        dismissErrorBtn: document.getElementById('dismissErrorBtn'),
        refsSearchInput: document.getElementById('refsSearchInput'),
        refsTree: document.getElementById('refsTree'),
        graphHeaderCol: document.getElementById('graphHeaderCol'),
        logList: document.getElementById('logList'),
        logFooter: document.getElementById('logFooter'),
        detailsHeader: document.getElementById('detailsHeader'),
        filesCountLabel: document.getElementById('filesCountLabel'),
        viewTreeBtn: document.getElementById('viewTreeBtn'),
        viewFlatBtn: document.getElementById('viewFlatBtn'),
        filesList: document.getElementById('filesList'),
        leftPane: document.getElementById('leftPane'),
        rightPane: document.getElementById('rightPane'),
        splitterLeft: document.getElementById('splitterLeft'),
        splitterRight: document.getElementById('splitterRight')
      };

      function escapeHtml(text) {
        return String(text ?? '')
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;')
          .replace(/'/g, '&#39;');
      }

      function laneColor(index) {
        return LANE_COLORS[index % LANE_COLORS.length];
      }

      function showError(msg) {
        el.errorText.textContent = msg;
        el.errorBanner.classList.add('visible');
      }

      function hideError() {
        el.errorBanner.classList.remove('visible');
      }

      function postLoadLog() {
        if (!state.activeRepoId) return;
        vscode.postMessage({
          type: 'loadLog',
          repoId: state.activeRepoId,
          filter: { ...state.filter }
        });
      }

      function updateRefPill() {
        if (state.filter.ref) {
          el.refFilterLabel.textContent = state.filter.ref.replace(/^refs\\/(heads|remotes|tags)\\//, '');
          el.refFilterPill.classList.remove('hidden');
        } else {
          el.refFilterPill.classList.add('hidden');
        }
      }

      function renderRepos() {
        if (state.repos.length <= 1) {
          el.repoSelect.style.display = 'none';
          return;
        }
        el.repoSelect.style.display = '';
        el.repoSelect.innerHTML = state.repos
          .map((repo) =>
            '<option value="' + escapeHtml(repo.id) + '"' +
            (repo.id === state.activeRepoId ? ' selected' : '') + '>' +
            escapeHtml(repo.name) + '</option>'
          )
          .join('');
      }

      function renderRefsTree() {
        const snap = state.refsSnapshot;
        if (!snap) {
          el.refsTree.innerHTML = '<div class="empty-state">No refs loaded</div>';
          return;
        }

        const q = state.refsSearch.trim().toLowerCase();
        const allSelected = !state.filter.ref;
        let html = '<div class="ref-all-item' + (allSelected ? ' selected' : '') + '" data-ref="">' +
          '<span>All Branches</span></div>';

        // HEAD section
        const headText = snap.detached
          ? 'HEAD (detached ' + (snap.headOid ? snap.headOid.slice(0, 7) : '') + ')'
          : (snap.headRef ? snap.headRef.replace(/^refs\\/heads\\//, '') : 'HEAD');
        if (!q || headText.toLowerCase().includes(q) || 'head'.includes(q)) {
          const headCollapsed = !!state.collapsedGroups.head;
          html += '<div class="ref-group-header" data-group="head">' +
            '<span class="ref-group-title">' + (headCollapsed ? '&#9656;' : '&#9662;') + ' HEAD</span>' +
            '<span class="ref-count">1</span></div>';
          if (!headCollapsed) {
            const isSel = state.filter.ref === 'HEAD';
            html += '<div class="ref-item' + (isSel ? ' selected' : '') + '" data-ref="HEAD" title="HEAD">' +
              '<span class="ref-head-dot"></span>' +
              '<span class="ref-item-name">' + escapeHtml(headText) + '</span></div>';
          }
        }

        const groups = [
          { key: 'local', label: 'Local', items: snap.refs.filter((r) => r.kind === 'local') },
          { key: 'remote', label: 'Remote', items: snap.refs.filter((r) => r.kind === 'remote') },
          { key: 'tag', label: 'Tags', items: snap.refs.filter((r) => r.kind === 'tag') }
        ];

        for (const group of groups) {
          const filtered = q
            ? group.items.filter((r) => r.name.toLowerCase().includes(q))
            : group.items;
          const collapsed = !!state.collapsedGroups[group.key];
          html += '<div class="ref-group-header" data-group="' + group.key + '">' +
            '<span class="ref-group-title">' + (collapsed ? '&#9656;' : '&#9662;') + ' ' + group.label + '</span>' +
            '<span class="ref-count">' + filtered.length + '</span></div>';
          if (!collapsed) {
            for (const item of filtered) {
              const isSel = state.filter.ref === item.fullName;
              html += '<div class="ref-item' + (isSel ? ' selected' : '') + '" data-ref="' + escapeHtml(item.fullName) + '" title="' + escapeHtml(item.name) + '">' +
                (item.isCurrent ? '<span class="ref-head-dot"></span>' : '') +
                '<span class="ref-item-name">' + escapeHtml(item.name) + '</span></div>';
            }
          }
        }

        el.refsTree.innerHTML = html;
      }

      function renderRowSvg(node, maxLanes, isMerge, isSelected) {
        const width = Math.max(maxLanes, 1) * LANE_WIDTH + 8;
        const midY = ROW_HEIGHT / 2;
        const cx = (lane) => 8 + lane * LANE_WIDTH;

        let paths = '';
        for (const inc of node.incoming) {
          const x = cx(inc.lane);
          paths += '<line x1="' + x + '" y1="0" x2="' + x + '" y2="' + midY + '" stroke="' + laneColor(inc.color) + '" stroke-width="2" />';
        }
        for (const out of node.outgoing) {
          const x1 = cx(out.fromLane);
          const x2 = cx(out.toLane);
          const color = laneColor(out.color);
          if (x1 === x2) {
            paths += '<line x1="' + x1 + '" y1="' + midY + '" x2="' + x2 + '" y2="' + ROW_HEIGHT + '" stroke="' + color + '" stroke-width="2" />';
          } else {
            paths += '<path d="M ' + x1 + ' ' + midY + ' C ' + x1 + ' ' + (ROW_HEIGHT - 2) + ', ' + x2 + ' ' + (midY + 2) + ', ' + x2 + ' ' + ROW_HEIGHT + '" fill="none" stroke="' + color + '" stroke-width="2" />';
          }
        }

        const nodeX = cx(node.lane);
        const nodeColor = laneColor(node.color);
        const radius = isMerge ? 4.5 : 3.8;
        const ring = isSelected ? '<circle cx="' + nodeX + '" cy="' + midY + '" r="' + (radius + 2.5) + '" fill="none" stroke="#ffffff" stroke-width="1.2" opacity="0.85" />' : '';
        const dot = isMerge
          ? '<circle cx="' + nodeX + '" cy="' + midY + '" r="' + radius + '" fill="var(--bg)" stroke="' + nodeColor + '" stroke-width="2" />'
          : '<circle cx="' + nodeX + '" cy="' + midY + '" r="' + radius + '" fill="' + nodeColor + '" />';

        return '<svg width="' + width + '" height="' + ROW_HEIGHT + '" viewBox="0 0 ' + width + ' ' + ROW_HEIGHT + '">' + paths + ring + dot + '</svg>';
      }

      function renderCommits() {
        if (!state.commits.length) {
          el.logList.innerHTML = '<div class="empty-state">No commits match the current filter.</div>';
          el.logFooter.style.display = 'none';
          return;
        }

        let maxLanes = 1;
        for (const node of state.layout) {
          if (node.width > maxLanes) maxLanes = node.width;
        }
        const graphWidth = Math.min(Math.max(maxLanes * LANE_WIDTH + 12, 40), 240);
        el.graphHeaderCol.style.width = graphWidth + 'px';

        const rowsHtml = state.commits.map((commit, idx) => {
          const node = state.layout[idx] || { lane: 0, color: 0, incoming: [], outgoing: [], width: 1 };
          const isSelected = commit.oid === state.selectedOid;
          const isMerge = commit.parents.length > 1;
          const badgesHtml = commit.refs.map((ref) => {
            const cls = ref.isHead ? 'badge-head' : 'badge-' + ref.kind;
            const label = ref.isHead && ref.kind === 'local' ? 'HEAD → ' + ref.name : ref.name;
            return '<span class="badge ' + cls + '">' + escapeHtml(label) + '</span>';
          }).join('');

          return '<div class="commit-row' + (isSelected ? ' selected' : '') + '" data-index="' + idx + '" data-oid="' + escapeHtml(commit.oid) + '" role="option" aria-selected="' + isSelected + '">' +
            '<div class="col-graph" style="width:' + graphWidth + 'px">' + renderRowSvg(node, maxLanes, isMerge, isSelected) + '</div>' +
            '<div class="col-subject">' + badgesHtml + '<span class="commit-subject-text" title="' + escapeHtml(commit.subject) + '">' + escapeHtml(commit.subject) + '</span></div>' +
            '<div class="col-author" title="' + escapeHtml(commit.author) + '">' + escapeHtml(commit.author) + '</div>' +
            '<div class="col-date">' + escapeHtml(commit.date) + '</div>' +
            '<div class="col-hash">' + escapeHtml(commit.shortOid) + '</div>' +
            '</div>';
        }).join('');

        el.logList.innerHTML = rowsHtml;

        if (state.limited) {
          el.logFooter.style.display = 'block';
          el.logFooter.textContent = 'Showing first ' + state.commits.length.toLocaleString() + ' commits. Use branch or author filters to narrow history.';
        } else {
          el.logFooter.style.display = 'block';
          el.logFooter.textContent = state.commits.length.toLocaleString() + ' commit' + (state.commits.length === 1 ? '' : 's');
        }
      }

      function selectCommitByIndex(index, parentOid) {
        if (index < 0 || index >= state.commits.length) return;
        const commit = state.commits[index];
        state.selectedOid = commit.oid;
        state.selectedCommitIndex = index;
        state.activeParentOid = parentOid;

        const rows = el.logList.querySelectorAll('.commit-row');
        rows.forEach((row) => {
          const oid = row.getAttribute('data-oid');
          row.classList.toggle('selected', oid === commit.oid);
          row.setAttribute('aria-selected', oid === commit.oid ? 'true' : 'false');
        });

        const selectedRow = el.logList.querySelector('.commit-row[data-index="' + index + '"]');
        if (selectedRow && typeof selectedRow.scrollIntoView === 'function') {
          selectedRow.scrollIntoView({ block: 'nearest' });
        }

        if (state.activeRepoId) {
          vscode.postMessage({
            type: 'selectCommit',
            repoId: state.activeRepoId,
            oid: commit.oid,
            parents: commit.parents,
            parentOid: parentOid
          });
        }
      }

      function renderDetails() {
        const d = state.details;
        if (!d) {
          el.detailsHeader.innerHTML = '<div class="empty-state">Select a commit to inspect details and changed files.</div>';
          el.filesCountLabel.textContent = 'Changed Files';
          el.filesList.innerHTML = '';
          return;
        }

        const parentsText = d.parents.length
          ? d.parents.map((p) => p.slice(0, 7)).join(', ')
          : '(root commit)';

        let parentCompareHtml = '';
        if (d.parents.length > 1) {
          const options = d.parents.map((p, i) => {
            const sel = (state.activeParentOid ? state.activeParentOid === p : i === 0) ? ' selected' : '';
            return '<option value="' + escapeHtml(p) + '"' + sel + '>Parent ' + (i + 1) + ' (' + escapeHtml(p.slice(0, 7)) + ')</option>';
          }).join('');
          parentCompareHtml = '<div class="parent-compare">' +
            '<span>Compare with:</span>' +
            '<select id="parentSelect" class="toolbar-select" style="flex:1;">' + options + '</select>' +
            '</div>';
        }

        el.detailsHeader.innerHTML =
          '<div class="details-subject">' + escapeHtml(d.subject) + '</div>' +
          (d.body ? '<div class="details-body">' + escapeHtml(d.body) + '</div>' : '') +
          '<div class="details-meta">' +
            '<span>Commit</span><span class="details-meta-value">' + escapeHtml(d.oid) + '</span>' +
            '<span>Author</span><span class="details-meta-value">' + escapeHtml(d.author) + (d.authorEmail ? ' &lt;' + escapeHtml(d.authorEmail) + '&gt;' : '') + '</span>' +
            '<span>Date</span><span class="details-meta-value">' + escapeHtml(d.date) + '</span>' +
            '<span>Parents</span><span class="details-meta-value">' + escapeHtml(parentsText) + '</span>' +
          '</div>' +
          parentCompareHtml;

        const parentSelect = document.getElementById('parentSelect');
        if (parentSelect) {
          parentSelect.addEventListener('change', () => {
            if (!state.activeRepoId || !state.details) return;
            state.activeParentOid = parentSelect.value;
            vscode.postMessage({
              type: 'selectCommit',
              repoId: state.activeRepoId,
              oid: state.details.oid,
              parents: state.details.parents,
              parentOid: parentSelect.value
            });
          });
        }

        renderChangedFiles();
      }

      function buildFileTree(changes) {
        const root = { name: '', path: '', dirs: new Map(), files: [] };
        changes.forEach((change, index) => {
          const segments = change.displayPath.split('/');
          let cursor = root;
          for (let i = 0; i < segments.length - 1; i += 1) {
            const seg = segments[i];
            const dirPath = cursor.path ? cursor.path + '/' + seg : seg;
            if (!cursor.dirs.has(seg)) {
              cursor.dirs.set(seg, { name: seg, path: dirPath, dirs: new Map(), files: [] });
            }
            cursor = cursor.dirs.get(seg);
          }
          cursor.files.push({ name: segments[segments.length - 1], change, index });
        });
        return root;
      }

      function renderTreeNodes(node, depth) {
        let html = '';
        const sortedDirs = Array.from(node.dirs.values()).sort((a, b) => a.name.localeCompare(b.name));
        for (const dir of sortedDirs) {
          const collapsed = !!state.collapsedDirs[dir.path];
          const pad = 8 + depth * 14;
          html += '<div class="folder-row" data-dir="' + escapeHtml(dir.path) + '" style="padding-left:' + pad + 'px">' +
            '<span>' + (collapsed ? '&#9656;' : '&#9662;') + '</span>' +
            '<span class="file-name">' + escapeHtml(dir.name) + '</span>' +
            '</div>';
          if (!collapsed) {
            html += renderTreeNodes(dir, depth + 1);
          }
        }
        const sortedFiles = [...node.files].sort((a, b) => a.name.localeCompare(b.name));
        for (const entry of sortedFiles) {
          const pad = 8 + depth * 14;
          const label = entry.change.status === 'R' && entry.change.oldPath
            ? entry.name + '  ←  ' + entry.change.oldPath
            : entry.name;
          html += '<div class="file-row" data-file-index="' + entry.index + '" style="padding-left:' + pad + 'px" title="' + escapeHtml(entry.change.displayPath) + '">' +
            '<span class="file-status status-' + escapeHtml(entry.change.status) + '">' + escapeHtml(entry.change.status) + '</span>' +
            '<span class="file-name">' + escapeHtml(label) + '</span>' +
            '</div>';
        }
        return html;
      }

      function renderChangedFiles() {
        const count = state.changes.length;
        el.filesCountLabel.textContent = count + ' Changed File' + (count === 1 ? '' : 's');
        if (!count) {
          el.filesList.innerHTML = '<div class="empty-state">No file changes in this comparison.</div>';
          return;
        }

        if (state.filesViewMode === 'flat') {
          el.filesList.innerHTML = state.changes.map((c, idx) => {
            const parts = c.displayPath.split('/');
            const fileName = parts.pop() || c.displayPath;
            const dir = parts.join('/');
            const label = c.status === 'R' && c.oldPath ? fileName + ' ← ' + c.oldPath : fileName;
            return '<div class="file-row" data-file-index="' + idx + '" title="' + escapeHtml(c.displayPath) + '">' +
              '<span class="file-status status-' + escapeHtml(c.status) + '">' + escapeHtml(c.status) + '</span>' +
              '<span class="file-name">' + escapeHtml(label) + '</span>' +
              (dir ? '<span class="file-dir">' + escapeHtml(dir) + '</span>' : '') +
              '</div>';
          }).join('');
        } else {
          const tree = buildFileTree(state.changes);
          el.filesList.innerHTML = renderTreeNodes(tree, 0);
        }
      }

      // Event Wiring
      let filterTimer = null;
      function scheduleFilterLoad() {
        clearTimeout(filterTimer);
        filterTimer = setTimeout(() => {
          postLoadLog();
        }, 180);
      }

      el.repoSelect.addEventListener('change', () => {
        state.activeRepoId = el.repoSelect.value;
        state.selectedOid = null;
        state.details = null;
        state.changes = [];
        renderDetails();
        vscode.postMessage({ type: 'selectRepo', repoId: state.activeRepoId });
      });

      el.searchInput.addEventListener('input', () => {
        state.filter.search = el.searchInput.value;
        scheduleFilterLoad();
      });

      el.authorInput.addEventListener('input', () => {
        state.filter.author = el.authorInput.value;
        scheduleFilterLoad();
      });

      el.clearRefFilterBtn.addEventListener('click', () => {
        state.filter.ref = '';
        updateRefPill();
        renderRefsTree();
        postLoadLog();
      });

      el.refreshBtn.addEventListener('click', () => {
        vscode.postMessage({
          type: 'refresh',
          repoId: state.activeRepoId || undefined,
          filter: { ...state.filter }
        });
      });

      el.dismissErrorBtn.addEventListener('click', hideError);

      el.refsSearchInput.addEventListener('input', () => {
        state.refsSearch = el.refsSearchInput.value;
        renderRefsTree();
      });

      el.refsTree.addEventListener('click', (event) => {
        const groupHeader = event.target.closest('.ref-group-header');
        if (groupHeader) {
          const group = groupHeader.getAttribute('data-group');
          if (group) {
            state.collapsedGroups[group] = !state.collapsedGroups[group];
            renderRefsTree();
          }
          return;
        }
        const refItem = event.target.closest('[data-ref]');
        if (refItem) {
          state.filter.ref = refItem.getAttribute('data-ref') || '';
          updateRefPill();
          renderRefsTree();
          postLoadLog();
        }
      });

      el.logList.addEventListener('click', (event) => {
        const row = event.target.closest('.commit-row');
        if (!row) return;
        const idx = Number.parseInt(row.getAttribute('data-index') || '-1', 10);
        if (idx >= 0) {
          el.logList.focus();
          selectCommitByIndex(idx);
        }
      });

      el.logList.addEventListener('keydown', (event) => {
        if (!state.commits.length) return;
        let next = state.selectedCommitIndex;
        if (event.key === 'ArrowDown') {
          next = Math.min(state.commits.length - 1, Math.max(0, next + 1));
        } else if (event.key === 'ArrowUp') {
          next = Math.max(0, next - 1);
        } else if (event.key === 'PageDown') {
          next = Math.min(state.commits.length - 1, Math.max(0, next + 15));
        } else if (event.key === 'PageUp') {
          next = Math.max(0, next - 15);
        } else {
          return;
        }
        event.preventDefault();
        if (next !== state.selectedCommitIndex) {
          selectCommitByIndex(next);
        }
      });

      el.viewTreeBtn.addEventListener('click', () => {
        state.filesViewMode = 'tree';
        el.viewTreeBtn.classList.add('active');
        el.viewFlatBtn.classList.remove('active');
        renderChangedFiles();
      });

      el.viewFlatBtn.addEventListener('click', () => {
        state.filesViewMode = 'flat';
        el.viewFlatBtn.classList.add('active');
        el.viewTreeBtn.classList.remove('active');
        renderChangedFiles();
      });

      el.filesList.addEventListener('click', (event) => {
        const folderRow = event.target.closest('.folder-row');
        if (folderRow) {
          const dir = folderRow.getAttribute('data-dir');
          if (dir) {
            state.collapsedDirs[dir] = !state.collapsedDirs[dir];
            renderChangedFiles();
          }
          return;
        }
        const fileRow = event.target.closest('.file-row');
        if (fileRow && state.activeRepoId && state.details) {
          const idx = Number.parseInt(fileRow.getAttribute('data-file-index') || '-1', 10);
          const change = state.changes[idx];
          if (change) {
            vscode.postMessage({
              type: 'openDiff',
              repoId: state.activeRepoId,
              commitOid: state.details.oid,
              parentOid: state.activeParentOid ?? state.details.parents[0],
              change
            });
          }
        }
      });

      // Resizable splitters
      function attachSplitter(splitter, targetPane, side) {
        splitter.addEventListener('mousedown', (startEvt) => {
          startEvt.preventDefault();
          const startX = startEvt.clientX;
          const startWidth = targetPane.getBoundingClientRect().width;
          splitter.classList.add('dragging');

          function onMove(moveEvt) {
            const delta = moveEvt.clientX - startX;
            const nextWidth = side === 'left' ? startWidth + delta : startWidth - delta;
            const clamped = Math.max(150, Math.min(600, nextWidth));
            targetPane.style.width = clamped + 'px';
          }

          function onUp() {
            splitter.classList.remove('dragging');
            window.removeEventListener('mousemove', onMove);
            window.removeEventListener('mouseup', onUp);
          }

          window.addEventListener('mousemove', onMove);
          window.addEventListener('mouseup', onUp);
        });
      }

      attachSplitter(el.splitterLeft, el.leftPane, 'left');
      attachSplitter(el.splitterRight, el.rightPane, 'right');

      // Message handler from Extension Host
      window.addEventListener('message', (event) => {
        const msg = event.data;
        if (!msg || typeof msg.type !== 'string') return;

        switch (msg.type) {
          case 'init':
            state.repos = msg.repos || [];
            state.activeRepoId = msg.activeRepoId || null;
            renderRepos();
            break;
          case 'refsLoaded':
            if (msg.repoId === state.activeRepoId) {
              state.refsSnapshot = msg.snapshot;
              renderRefsTree();
            }
            break;
          case 'logLoaded':
            if (msg.repoId === state.activeRepoId) {
              hideError();
              state.commits = msg.result.commits || [];
              state.layout = msg.result.layout || [];
              state.limited = !!msg.result.limited;
              renderCommits();

              if (state.commits.length > 0) {
                const existingIdx = state.selectedOid
                  ? state.commits.findIndex((c) => c.oid === state.selectedOid)
                  : -1;
                selectCommitByIndex(existingIdx >= 0 ? existingIdx : 0);
              } else {
                state.selectedOid = null;
                state.selectedCommitIndex = -1;
                state.details = null;
                state.changes = [];
                renderDetails();
              }
            }
            break;
          case 'commitDetailsLoaded':
            if (msg.repoId === state.activeRepoId && msg.details.oid === state.selectedOid) {
              state.details = msg.details;
              state.changes = msg.changes || [];
              state.activeParentOid = msg.activeParentOid;
              renderDetails();
            }
            break;
          case 'error':
            showError(msg.message || 'An unexpected error occurred.');
            break;
        }
      });

      vscode.postMessage({ type: 'ready' });
    })();
  </script>
</body>
</html>`;
}
