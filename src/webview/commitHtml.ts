// Markup, styles and script of the Commit tab. Embedded by webviewHtml.ts, so
// everything is scoped with #commitTab and a "c-" prefix.
export const commitStyles = `
    #commitTab .c-app { display: flex; height: 100%; }
    #commitTab .c-left { flex: 1 1 0; display: flex; flex-direction: column; min-width: 0; min-height: 0; }
    #commitTab .c-right { flex: 0 0 45%; display: flex; flex-direction: column; gap: 6px; padding: 8px; min-width: 0;
      min-height: 0; }
    #commitTab .c-splitter { flex: 0 0 4px; cursor: col-resize; background: var(--vscode-panel-border); }
    #commitTab .c-splitter:hover, #commitTab .c-splitter.c-dragging { background: var(--vscode-focusBorder); }
    /* Narrow (side bar): file list on top, commit box below. */
    @media (max-width: 620px) {
      #commitTab .c-app { flex-direction: column; }
      #commitTab .c-right { flex-basis: 210px; }
      #commitTab .c-splitter { cursor: row-resize; }
    }
    #commitTab .c-toolbar { display: flex; gap: 4px; align-items: center; padding: 4px 6px;
      border-bottom: 1px solid var(--vscode-panel-border); }
    #commitTab button { font: inherit; cursor: pointer; border: 0; border-radius: 3px; padding: 3px 10px;
      color: var(--vscode-button-secondaryForeground); background: var(--vscode-button-secondaryBackground); }
    #commitTab button.c-primary { color: var(--vscode-button-foreground); background: var(--vscode-button-background); }
    #commitTab button:disabled { opacity: 0.45; cursor: default; }
    #commitTab .c-toolbar button { background: transparent; color: var(--vscode-foreground); font-size: 14px; padding: 1px 7px; }
    #commitTab .c-toolbar button:hover:not(:disabled) { background: var(--vscode-list-hoverBackground); }
    #commitTab select { font: inherit; color: var(--vscode-dropdown-foreground); background: var(--vscode-dropdown-background); }
    #commitTab .c-muted { color: var(--vscode-descriptionForeground); }
    #commitTab .c-grow { flex: 1; }
    #commitTab .c-list { flex: 1; overflow: auto; padding: 4px 0; outline: none; }
    #commitTab .c-row { display: flex; align-items: center; gap: 6px; height: 22px; padding: 0 8px; white-space: nowrap; cursor: default; }
    #commitTab .c-row:hover { background: var(--vscode-list-hoverBackground); }
    #commitTab .c-row.c-selected { background: var(--vscode-list-activeSelectionBackground); color: var(--vscode-list-activeSelectionForeground); }
    #commitTab .c-row.c-file { padding-left: 34px; }
    #commitTab .c-twisty { width: 10px; }
    #commitTab .c-status { width: 12px; font-weight: 700; text-align: center; }
    #commitTab .c-s-M { color: var(--vscode-gitDecoration-modifiedResourceForeground, #6c9ee8); }
    #commitTab .c-s-A { color: var(--vscode-gitDecoration-addedResourceForeground, #73c991); }
    #commitTab .c-s-D { color: var(--vscode-gitDecoration-deletedResourceForeground, #999999); }
    #commitTab .c-s-R { color: var(--vscode-gitDecoration-renamedResourceForeground, #73c991); }
    #commitTab .c-s-U, #commitTab .c-s-q { color: var(--vscode-gitDecoration-untrackedResourceForeground, #e2735f); }
    #commitTab .c-dir { overflow: hidden; text-overflow: ellipsis; opacity: 0.65; }
    #commitTab textarea { flex: 1; min-height: 50px; resize: none; font: inherit; padding: 6px; border-radius: 3px;
      color: var(--vscode-input-foreground); background: var(--vscode-input-background);
      border: 1px solid var(--vscode-input-border, var(--vscode-panel-border)); }
    #commitTab .c-actions { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; }
    #commitTab .c-notice { display: none; white-space: pre-wrap; user-select: text; max-height: 80px; overflow: auto; }
    #commitTab .c-notice.c-visible { display: block; }
    #commitTab #c-errorText { color: var(--vscode-errorForeground); }
    #commitTab #c-warnText { color: var(--vscode-editorWarning-foreground, #cca700); }
    #commitTab .c-menu { display: none; position: fixed; z-index: 10; padding: 4px; border-radius: 4px; min-width: 150px;
      background: var(--vscode-menu-background); border: 1px solid var(--vscode-menu-border, var(--vscode-panel-border)); }
    #commitTab .c-menu.c-visible { display: flex; flex-direction: column; }
    #commitTab .c-menu button { text-align: left; background: transparent; color: var(--vscode-menu-foreground); }
    #commitTab .c-menu button:hover:not(:disabled) { background: var(--vscode-list-hoverBackground); }
`;

export const commitBody = `
  <div class="c-app">
    <div class="c-left">
      <div class="c-toolbar">
        <button id="c-refreshBtn" type="button" title="Refresh">&#x27F3;</button>
        <button id="c-rollbackBtn" type="button" title="Rollback checked (or selected) files">&#x21B6;</button>
        <button id="c-expandBtn" type="button" title="Expand All">&#x25BE;</button>
        <button id="c-collapseBtn" type="button" title="Collapse All">&#x25B8;</button>
        <select id="c-repoSelect" hidden></select>
        <span class="c-grow"></span>
        <span id="c-branchLabel" class="c-muted"></span>
      </div>
      <div id="c-list" class="c-list" tabindex="0"></div>
    </div>
    <div id="c-splitter" class="c-splitter" role="separator" title="Drag to resize"></div>
    <div class="c-right">
      <label><input id="c-amend" type="checkbox" /> Amend last commit</label>
      <textarea id="c-message" placeholder="Commit Message" spellcheck="false"></textarea>
      <div id="c-warnText" class="c-notice"></div>
      <div id="c-errorText" class="c-notice"></div>
      <div class="c-actions">
        <button id="c-commitBtn" class="c-primary" type="button" title="Ctrl+Enter">Commit</button>
        <button id="c-pushBtn" type="button">Commit and Push...</button>
        <span id="c-countLabel" class="c-muted"></span>
      </div>
    </div>
  </div>
  <div id="c-menu" class="c-menu">
    <button id="c-menuDiff" type="button">Show Diff</button>
    <button id="c-menuSource" type="button">Jump to Source (F4)</button>
    <button id="c-menuRollback" type="button">Rollback...</button>
  </div>
`;

/** Runs inside the Git Log script, where `vscode` is the acquired API. */
export const commitScript = `
    (function (api) {
      const vscode = { postMessage: (m) => api.postMessage(Object.assign({ scope: 'commit' }, m)) };
      const $ = (id) => document.getElementById('c-' + id);
      const isActive = () => document.body.dataset.tab === 'commit';
      const state = {
        repoId: null, files: [], checked: new Set(), collapsed: new Set(), selected: null,
        lastMessage: '', pushed: false, busy: false, draft: ''
      };
      const groups = [
        { key: 'changes', label: 'Changes', match: (f) => f.status !== '?' },
        { key: 'unversioned', label: 'Unversioned Files', match: (f) => f.status === '?' }
      ];

      function span(className, text) {
        const node = document.createElement('span');
        node.className = className;
        node.textContent = text;
        return node;
      }

      function checkbox(checked, indeterminate, onChange) {
        const box = document.createElement('input');
        box.type = 'checkbox';
        box.checked = checked;
        box.indeterminate = indeterminate;
        box.addEventListener('click', (event) => event.stopPropagation());
        box.addEventListener('dblclick', (event) => event.stopPropagation());
        box.addEventListener('change', () => onChange(box.checked));
        return box;
      }

      function setChecked(files, value) {
        files.forEach((f) => (value ? state.checked.add(f.path) : state.checked.delete(f.path)));
        render();
      }

      function render() {
        const list = $('list');
        list.textContent = '';
        groups.forEach((group) => {
          const files = state.files.filter(group.match);
          if (!files.length) return;
          const count = files.filter((f) => state.checked.has(f.path)).length;
          const open = !state.collapsed.has(group.key);
          const head = document.createElement('div');
          head.className = 'c-row';
          head.append(
            span('c-twisty', open ? String.fromCharCode(9662) : String.fromCharCode(9656)),
            checkbox(count === files.length, count > 0 && count < files.length, (v) => setChecked(files, v)),
            span('', group.label),
            span('c-muted', files.length + (files.length === 1 ? ' file' : ' files'))
          );
          head.addEventListener('click', () => {
            if (open) state.collapsed.add(group.key);
            else state.collapsed.delete(group.key);
            render();
          });
          list.append(head);
          if (!open) return;
          files.forEach((file) => {
            const slash = file.path.lastIndexOf('/');
            const row = document.createElement('div');
            row.className = 'c-row c-file' + (state.selected === file.path ? ' c-selected' : '');
            row.dataset.path = file.path;
            row.title = file.oldPath ? file.oldPath + ' -> ' + file.path : file.path;
            const cls = 'c-s-' + (file.status === '?' ? 'q' : file.status);
            row.append(
              checkbox(state.checked.has(file.path), false, (v) => setChecked([file], v)),
              span('c-status ' + cls, file.status),
              span(cls, file.path.slice(slash + 1)),
              span('c-dir', slash > 0 ? file.path.slice(0, slash) : '')
            );
            row.addEventListener('click', () => { select(file.path); send('openDiff'); });
            row.addEventListener('dblclick', () => send('openSource'));
            list.append(row);
          });
        });
        if (!state.files.length) {
          list.append(span('c-row c-muted', 'No local changes.'));
        }
        updateControls();
      }

      function select(path) {
        state.selected = path;
        document.querySelectorAll('.c-row.c-file').forEach((row) => {
          row.classList.toggle('c-selected', row.dataset.path === path);
        });
        updateControls();
      }

      function send(type) {
        if (state.repoId && state.selected) {
          vscode.postMessage({ type: type, repoId: state.repoId, path: state.selected });
        }
      }

      function rollbackTargets() {
        const paths = state.checked.size ? Array.from(state.checked) : state.selected ? [state.selected] : [];
        return paths.filter((p) => state.files.some((f) => f.path === p && f.status !== '?'));
      }

      function updateControls() {
        const amend = $('amend').checked;
        const ready = !state.busy && !!state.repoId && !!$('message').value.trim() &&
          (state.checked.size > 0 || amend || state.merging);
        $('commitBtn').disabled = !ready;
        $('pushBtn').disabled = !ready;
        $('rollbackBtn').disabled = state.busy || !rollbackTargets().length;
        $('countLabel').textContent = state.checked.size + ' of ' + state.files.length + ' selected';
        const warn = amend && state.pushed ? 'The last commit is already on a remote. Amending it will require a force push.' : '';
        $('warnText').textContent = warn;
        $('warnText').classList.toggle('c-visible', !!warn);
      }

      function showError(message) {
        $('errorText').textContent = message || '';
        $('errorText').classList.toggle('c-visible', !!message);
      }

      function commit(push) {
        if ($('commitBtn').disabled) return;
        state.busy = true;
        showError('');
        updateControls();
        vscode.postMessage({
          type: 'commit', repoId: state.repoId, paths: Array.from(state.checked),
          message: $('message').value, amend: $('amend').checked, push: push
        });
      }

      function rollback(paths) {
        if (state.repoId && paths.length) {
          showError('');
          vscode.postMessage({ type: 'rollback', repoId: state.repoId, paths: paths });
        }
      }

      $('splitter').addEventListener('mousedown', (start) => {
        start.preventDefault();
        const bar = $('splitter');
        const right = bar.nextElementSibling;
        const app = bar.parentElement;
        const stacked = getComputedStyle(app).flexDirection === 'column';
        const from = stacked ? start.clientY : start.clientX;
        const size = stacked ? right.offsetHeight : right.offsetWidth;
        const total = stacked ? app.clientHeight : app.clientWidth;
        const onMove = (event) => {
          const next = size - ((stacked ? event.clientY : event.clientX) - from);
          right.style.flexBasis = Math.max(stacked ? 120 : 220, Math.min(next, total - 160)) + 'px';
        };
        const onUp = () => {
          bar.classList.remove('c-dragging');
          window.removeEventListener('mousemove', onMove);
          window.removeEventListener('mouseup', onUp);
        };
        bar.classList.add('c-dragging');
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
      });

      function hideMenu() { $('menu').classList.remove('c-visible'); }

      $('refreshBtn').addEventListener('click', () => { showError(''); vscode.postMessage({ type: 'refresh' }); });
      $('rollbackBtn').addEventListener('click', () => rollback(rollbackTargets()));
      $('expandBtn').addEventListener('click', () => { state.collapsed.clear(); render(); });
      $('collapseBtn').addEventListener('click', () => { groups.forEach((g) => state.collapsed.add(g.key)); render(); });
      $('repoSelect').addEventListener('change', () => {
        state.checked.clear();
        state.selected = null;
        $('amend').checked = false;
        $('message').value = '';
        vscode.postMessage({ type: 'selectRepo', repoId: $('repoSelect').value });
      });
      $('message').addEventListener('input', updateControls);
      $('amend').addEventListener('change', () => {
        const box = $('message');
        if ($('amend').checked) {
          state.draft = box.value;
          if (!box.value.trim()) box.value = state.lastMessage;
        } else if (box.value === state.lastMessage) {
          box.value = state.draft;
        }
        updateControls();
      });
      $('commitBtn').addEventListener('click', () => commit(false));
      $('pushBtn').addEventListener('click', () => commit(true));

      $('menuDiff').addEventListener('click', () => { hideMenu(); send('openDiff'); });
      $('menuSource').addEventListener('click', () => { hideMenu(); send('openSource'); });
      $('menuRollback').addEventListener('click', () => { hideMenu(); rollback([state.selected]); });

      document.addEventListener('contextmenu', (event) => {
        if (!isActive()) return;
        const row = event.target.closest('.c-row.c-file');
        if (!row) { hideMenu(); return; }
        event.preventDefault();
        select(row.dataset.path);
        $('menuRollback').disabled = !state.files.some((f) => f.path === state.selected && f.status !== '?');
        const menu = $('menu');
        menu.classList.add('c-visible');
        const rect = menu.getBoundingClientRect();
        menu.style.left = Math.min(event.clientX, Math.max(4, window.innerWidth - rect.width - 4)) + 'px';
        menu.style.top = Math.min(event.clientY, Math.max(4, window.innerHeight - rect.height - 4)) + 'px';
      });
      document.addEventListener('click', (event) => { if (!$('menu').contains(event.target)) hideMenu(); });
      window.addEventListener('blur', hideMenu);

      document.addEventListener('keydown', (event) => {
        if (!isActive()) return;
        if (event.key === 'Escape') hideMenu();
        if (event.key === 'F4') { event.preventDefault(); send('openSource'); }
        if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) { event.preventDefault(); commit(false); }
      });

      window.addEventListener('message', (event) => {
        const msg = event.data;
        if (!msg || msg.scope !== 'commit') return;
        if (msg.type === 'status') {
          const select = $('repoSelect');
          select.textContent = '';
          msg.repos.forEach((repo) => select.add(new Option(repo.name, repo.id, false, repo.id === msg.repoId)));
          select.hidden = msg.repos.length < 2;
          state.repoId = msg.repoId;
          state.files = msg.status.files;
          document.getElementById('commitCount').textContent = state.files.length || '';
          state.lastMessage = msg.status.lastMessage;
          state.pushed = msg.status.lastCommitPushed;
          state.merging = msg.status.merging;
          const present = new Set(state.files.map((f) => f.path));
          state.checked.forEach((p) => { if (!present.has(p)) state.checked.delete(p); });
          if (!present.has(state.selected)) state.selected = null;
          $('branchLabel').textContent = msg.status.branch;
          hideMenu();
          render();
        } else if (msg.type === 'done') {
          state.busy = false;
          if (msg.committed) {
            $('message').value = '';
            $('amend').checked = false;
            state.draft = '';
          }
          showError(msg.error);
          updateControls();
        } else if (msg.type === 'stepFile') {
          const order = Array.from(document.querySelectorAll('.c-row.c-file')).map((row) => row.dataset.path);
          // Past either end, wrap around to the other one.
            const next = order[(order.indexOf(state.selected) + msg.direction + order.length) % order.length];
          if (next !== undefined) {
            select(next);
            send('openDiff');
          }
        } else if (msg.type === 'error') {
          showError(msg.message);
        }
      });

      vscode.postMessage({ type: 'ready' });
    })(vscode);
`;
