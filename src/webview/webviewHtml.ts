import { commitBody, commitScript, commitStyles } from './commitHtml';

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
  <title>GitRabby</title>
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

    /* Per-pane 32px Toolbars (PhpStorm Style) */
    .pane-toolbar {
      display: flex;
      align-items: center;
      gap: 4px;
      height: 32px;
      padding: 0 6px;
      background: var(--bg-header);
      border-bottom: 1px solid var(--border);
      flex-shrink: 0;
    }

    .search-box {
      position: relative;
      display: flex;
      align-items: center;
      height: 24px;
      background: var(--input-bg);
      border: 1px solid var(--input-border);
      border-radius: 3px;
      padding: 0 4px 0 6px;
      gap: 4px;
    }

    .search-box:focus-within {
      border-color: var(--focus-border);
    }

    .search-box-left {
      width: 100%;
    }

    .search-box-center {
      flex: 0 1 240px;
      min-width: 150px;
    }

    .search-icon {
      color: var(--fg-muted);
      flex-shrink: 0;
      display: inline-flex;
      align-items: center;
    }

    .search-box input {
      flex: 1;
      min-width: 0;
      height: 100%;
      border: none;
      background: transparent;
      color: var(--input-fg);
      font-size: 12px;
      outline: none;
      padding: 0;
    }

    .search-inline-btn {
      height: 18px;
      min-width: 20px;
      padding: 0 4px;
      border: 1px solid transparent;
      border-radius: 2px;
      background: transparent;
      color: var(--fg-muted);
      font-family: var(--vscode-editor-font-family, monospace);
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .search-inline-btn:hover {
      background: var(--bg-hover);
      color: var(--fg);
    }

    .search-inline-btn.active {
      background: var(--bg-selected);
      color: var(--fg-selected);
      border-color: var(--focus-border);
    }

    .toolbar-select {
      height: 22px;
      padding: 0 6px;
      background: var(--input-bg);
      color: var(--input-fg);
      border: 1px solid var(--input-border);
      border-radius: 3px;
      font-size: 11px;
      outline: none;
      max-width: 130px;
    }

    .toolbar-select:focus {
      border-color: var(--focus-border);
    }

    .filter-dropdown-wrap {
      position: relative;
      display: inline-flex;
      align-items: center;
      flex-shrink: 0;
    }

    .filter-pill-btn {
      height: 24px;
      padding: 0 6px;
      background: transparent;
      color: var(--fg);
      border: 1px solid transparent;
      border-radius: 3px;
      font-size: 12px;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 4px;
      max-width: 180px;
      white-space: nowrap;
    }

    .filter-pill-btn:hover {
      background: var(--bg-hover);
    }

    .filter-pill-btn.active {
      background: rgba(53, 116, 240, 0.16);
      color: var(--fg);
      border-color: rgba(53, 116, 240, 0.35);
    }

    .filter-pill-prefix {
      color: var(--fg-muted);
    }

    .filter-pill-value {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-weight: 500;
    }

    .filter-pill-caret {
      font-size: 10px;
      color: var(--fg-muted);
    }

    .filter-pill-clear {
      display: none;
      margin-left: 1px;
      padding: 0 3px;
      border-radius: 2px;
      font-size: 13px;
      line-height: 16px;
      color: var(--fg-muted);
    }

    .filter-pill-btn.active .filter-pill-clear {
      display: inline-block;
    }

    .filter-pill-clear:hover {
      background: rgba(255, 255, 255, 0.14);
      color: var(--fg);
    }

    .icon-btn {
      width: 24px;
      height: 24px;
      padding: 0;
      border: 1px solid transparent;
      border-radius: 3px;
      background: transparent;
      color: var(--fg-muted);
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .icon-btn:hover:not(:disabled) {
      background: var(--bg-hover);
      color: var(--fg);
    }

    .icon-btn.active {
      background: var(--bg-selected);
      color: var(--fg-selected);
    }

    .icon-btn:disabled {
      opacity: 0.38;
      cursor: default;
    }

    .toolbar-spacer {
      flex: 1;
      min-width: 4px;
    }

    .filter-dropdown {
      display: none;
      position: absolute;
      top: calc(100% + 4px);
      left: 0;
      z-index: 200;
      width: 280px;
      max-height: 360px;
      background: var(--bg-sidebar);
      border: 1px solid var(--focus-border);
      border-radius: 4px;
      box-shadow: 0 6px 18px rgba(0, 0, 0, 0.45);
      flex-direction: column;
      overflow: hidden;
    }

    .filter-dropdown.open {
      display: flex;
    }

    #authorDropdown {
      left: auto;
      right: 0;
    }

    .filter-dropdown-search-wrap {
      padding: 6px;
      border-bottom: 1px solid var(--border);
      flex-shrink: 0;
    }

    .filter-dropdown-search {
      width: 100%;
      height: 24px;
      padding: 0 7px;
      background: var(--input-bg);
      color: var(--input-fg);
      border: 1px solid var(--input-border);
      border-radius: 3px;
      font-size: 12px;
      outline: none;
    }

    .filter-dropdown-search:focus {
      border-color: var(--focus-border);
    }

    .filter-dropdown-list {
      flex: 1;
      overflow-y: auto;
      padding: 4px 0;
    }

    .dropdown-group-label {
      padding: 4px 10px 2px;
      font-size: 10px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--fg-muted);
    }

    .dropdown-item {
      display: flex;
      align-items: center;
      gap: 7px;
      padding: 4px 10px;
      cursor: pointer;
      white-space: nowrap;
      overflow: hidden;
    }

    .dropdown-item:hover {
      background: var(--bg-hover);
    }

    .dropdown-item.selected {
      background: var(--bg-selected);
      color: var(--fg-selected);
    }

    .dropdown-item-check {
      width: 14px;
      height: 14px;
      border: 1px solid var(--input-border);
      border-radius: 2px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 10px;
      flex-shrink: 0;
      background: var(--input-bg);
    }

    .dropdown-item.selected .dropdown-item-check {
      background: var(--focus-border);
      border-color: var(--focus-border);
      color: #ffffff;
    }

    .dropdown-item-main {
      flex: 1;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .dropdown-item-sub {
      color: var(--fg-muted);
      font-size: 11px;
      margin-left: 4px;
    }

    .dropdown-item.selected .dropdown-item-sub {
      color: var(--fg-selected);
      opacity: 0.85;
    }

    .dropdown-item-count {
      font-size: 10px;
      color: var(--fg-muted);
      background: var(--badge-bg);
      padding: 0 5px;
      border-radius: 8px;
      line-height: 16px;
      flex-shrink: 0;
    }

    .dropdown-divider {
      height: 1px;
      background: var(--border);
      margin: 4px 0;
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
      width: 235px;
      min-width: 150px;
      background: var(--bg-sidebar);
      flex-shrink: 0;
    }

    .pane-center {
      flex: 1 1 0;
      min-width: 300px;
      background: var(--bg);
    }

    /* Shares the space with the commit list equally until the splitter is dragged. */
    .pane-right {
      flex: 1 1 0;
      min-width: 220px;
      background: var(--bg-sidebar);
    }

    .splitter {
      width: 1px;
      background: var(--border);
      cursor: col-resize;
      flex-shrink: 0;
      position: relative;
      transition: background 0.1s;
    }

    .splitter::after {
      content: '';
      position: absolute;
      inset: 0 -2px;
    }

    .splitter:hover, .splitter.dragging {
      background: var(--focus-border);
      width: 2px;
    }

    .splitter-horizontal {
      height: 1px;
      background: var(--border);
      cursor: row-resize;
      flex-shrink: 0;
      position: relative;
      transition: background 0.1s;
    }

    .splitter-horizontal::after {
      content: '';
      position: absolute;
      inset: -2px 0;
    }

    .splitter-horizontal:hover, .splitter-horizontal.dragging {
      background: var(--focus-border);
      height: 2px;
    }

    /* Left Pane: Hierarchical Branches & Refs Tree */
    .refs-tree {
      flex: 1;
      overflow-y: auto;
      padding: 4px 0;
    }

    .ref-row {
      display: flex;
      align-items: center;
      gap: 5px;
      height: 22px;
      padding-right: 8px;
      cursor: pointer;
      white-space: nowrap;
      overflow: hidden;
      font-size: 12px;
    }

    .ref-row:hover {
      background: var(--bg-hover);
    }

    .ref-row.selected {
      background: var(--bg-selected);
      color: var(--fg-selected);
    }

    .ref-row-chevron {
      width: 12px;
      text-align: center;
      font-size: 10px;
      color: var(--fg-muted);
      flex-shrink: 0;
    }

    .ref-row-icon {
      display: inline-flex;
      align-items: center;
      color: var(--fg-muted);
      flex-shrink: 0;
    }

    .ref-row.selected .ref-row-chevron,
    .ref-row.selected .ref-row-icon {
      color: var(--fg-selected);
    }

    .ref-item-name {
      overflow: hidden;
      text-overflow: ellipsis;
      flex: 1;
    }

    .ref-head-star {
      color: #e5c07b;
      font-size: 11px;
      flex-shrink: 0;
    }

    /* Center Pane: Commit Graph & Table */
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
      padding: 0 8px 0 6px;
      cursor: pointer;
      white-space: nowrap;
      overflow: hidden;
      gap: 6px;
    }

    .commit-row:hover {
      background: var(--bg-hover);
    }

    .commit-row.selected {
      background: var(--bg-selected);
      color: var(--fg-selected);
    }

    .commit-row.is-merge .commit-subject-text {
      color: var(--fg-muted);
    }

    .commit-row.selected .commit-subject-text,
    .commit-row.selected .col-author,
    .commit-row.selected .col-date {
      color: var(--fg-selected);
    }

    .col-graph {
      flex-shrink: 0;
      height: var(--row-height);
      display: block;
      overflow: hidden;
      padding: 0;
      margin: 0;
    }

    .col-subject {
      flex: 1 1 auto;
      min-width: 80px;
      display: flex;
      align-items: center;
      overflow: hidden;
    }

    .col-refs {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      flex-shrink: 1;
      max-width: 240px;
      overflow: hidden;
      justify-content: flex-end;
    }

    .col-author {
      width: 92px;
      flex-shrink: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      color: var(--fg-muted);
    }

    .col-date {
      width: 138px;
      flex-shrink: 0;
      white-space: nowrap;
      text-align: right;
      color: var(--fg-muted);
      font-variant-numeric: tabular-nums;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .commit-subject-text {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .badge {
      display: inline-flex;
      align-items: center;
      gap: 3px;
      height: 17px;
      padding: 0 5px;
      border-radius: 3px;
      font-size: 11px;
      font-weight: 500;
      white-space: nowrap;
      flex-shrink: 0;
      background: rgba(255, 255, 255, 0.06);
      color: var(--fg);
      border: 1px solid rgba(255, 255, 255, 0.11);
      max-width: 155px;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .badge-icon {
      flex-shrink: 0;
      display: inline-flex;
      align-items: center;
    }

    .badge-head .badge-icon { color: #e5c07b; }
    .badge-local .badge-icon { color: #629755; }
    .badge-remote .badge-icon { color: #9876aa; }
    .badge-tag .badge-icon { color: #e5c07b; }

    .log-footer {
      padding: 4px 10px;
      font-size: 11px;
      color: var(--fg-muted);
      border-top: 1px solid var(--border);
      background: var(--bg-header);
      flex-shrink: 0;
    }

    /* Right Pane: Changed Files (top) & Commit Details (bottom) */
    .details-header {
      padding: 10px 12px;
      user-select: text;
      flex-shrink: 0;
      height: 152px;
      min-height: 76px;
      overflow-y: auto;
      background: var(--bg-sidebar);
    }

    .details-subject {
      font-size: 12.5px;
      font-weight: 600;
      margin-bottom: 6px;
      word-break: break-word;
      color: var(--fg);
    }

    .details-body {
      font-family: var(--vscode-editor-font-family, monospace);
      font-size: 11.5px;
      white-space: pre-wrap;
      color: var(--fg-muted);
      margin: 4px 0 8px;
      line-height: 1.45;
    }

    .details-oneline {
      font-size: 11.5px;
      color: var(--fg-muted);
      line-height: 1.5;
      margin-bottom: 4px;
    }

    .details-hash-btn {
      font-family: var(--vscode-editor-font-family, monospace);
      color: var(--fg);
      background: transparent;
      border: none;
      padding: 0 2px;
      cursor: pointer;
      font-size: 11.5px;
      border-radius: 2px;
    }

    .details-hash-btn:hover {
      background: var(--bg-hover);
      text-decoration: underline;
    }

    .details-email {
      color: #589df6;
    }

    .details-refs-line {
      font-size: 11.5px;
      color: var(--fg-muted);
      margin-top: 4px;
      word-break: break-word;
    }

    .parent-compare {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      font-size: 11px;
      color: var(--fg-muted);
      margin-left: 4px;
    }

    .files-list {
      flex: 1;
      min-height: 80px;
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

    .file-row.selected {
      background: var(--bg-selected);
      color: var(--fg-selected);
    }

    .file-row.selected .file-dir {
      color: var(--fg-selected);
      opacity: 0.85;
    }

    .file-status {
      width: 14px;
      text-align: center;
      font-family: var(--vscode-editor-font-family, monospace);
      font-size: 11px;
      font-weight: 700;
      flex-shrink: 0;
    }

    .status-A { color: #629755; }
    .status-M { color: #589df6; }
    .status-D { color: #8c8c8c; }
    .status-R, .status-C { color: #b388ff; }
    .status-T, .status-U { color: #c586c0; }

    /* File names take the colour of their change status (PhpStorm style). */
    .file-status.status-A ~ .file-name { color: #629755; }
    .file-status.status-M ~ .file-name { color: #589df6; }
    .file-status.status-D ~ .file-name { color: #8c8c8c; }
    .file-status.status-R ~ .file-name, .file-status.status-C ~ .file-name { color: #b388ff; }
    .file-status.status-T ~ .file-name, .file-status.status-U ~ .file-name { color: #c586c0; }
    .file-row.selected .file-status ~ .file-name { color: inherit; }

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

    .file-identical-tag {
      color: var(--fg-muted);
      font-size: 10.5px;
      font-style: italic;
      flex-shrink: 0;
      opacity: 0.85;
    }

    .multi-commit-list {
      margin: 6px 0 0;
      padding: 0;
      list-style: none;
      display: flex;
      flex-direction: column;
      gap: 3px;
      font-size: 11.5px;
    }

    .multi-commit-item {
      display: flex;
      align-items: center;
      gap: 6px;
      white-space: nowrap;
      overflow: hidden;
    }

    .multi-commit-item code {
      font-family: var(--vscode-editor-font-family, monospace);
      color: #6897bb;
      flex-shrink: 0;
    }

    .multi-commit-item span {
      overflow: hidden;
      text-overflow: ellipsis;
      color: var(--fg);
    }

    .empty-state {
      padding: 16px;
      color: var(--fg-muted);
      text-align: center;
      font-size: 12px;
    }

    .selection-badge {
      padding: 2px 8px;
      border-radius: 10px;
      background: var(--bg-selected);
      color: var(--fg-selected);
      font-size: 11px;
      font-weight: 600;
      white-space: nowrap;
      flex-shrink: 0;
    }

    .rebase-banner {
      display: none;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 7px 12px;
      background: rgba(204, 167, 0, 0.16);
      border-bottom: 1px solid rgba(204, 167, 0, 0.55);
      color: var(--fg);
      font-size: 12px;
    }

    .rebase-banner.visible {
      display: flex;
    }

    .rebase-banner-actions {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-shrink: 0;
    }

    .btn-primary {
      background: var(--vscode-button-background, #3574f0);
      color: var(--vscode-button-foreground, #ffffff);
      border-color: transparent;
    }

    .btn-primary:hover {
      background: var(--vscode-button-hoverBackground, #2e65d8);
    }

    .btn-danger {
      background: rgba(241, 76, 76, 0.2);
      border-color: rgba(241, 76, 76, 0.5);
      color: #f88080;
    }

    .btn-danger:hover {
      background: rgba(241, 76, 76, 0.32);
    }

    .btn:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    .context-menu {
      display: none;
      position: fixed;
      z-index: 1000;
      min-width: 220px;
      padding: 4px 0;
      background: var(--vscode-menu-background, #2b2d30);
      color: var(--vscode-menu-foreground, var(--fg));
      border: 1px solid var(--vscode-menu-border, var(--border));
      border-radius: 5px;
      box-shadow: 0 6px 20px rgba(0, 0, 0, 0.45);
      font-size: 12px;
    }

    .context-menu.visible {
      display: block;
    }

    .context-menu-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      width: 100%;
      padding: 6px 14px;
      border: none;
      background: transparent;
      color: inherit;
      font: inherit;
      text-align: left;
      cursor: pointer;
    }

    .context-menu-item:hover:not(:disabled) {
      background: var(--vscode-menu-selectionBackground, var(--bg-selected));
      color: var(--vscode-menu-selectionForeground, var(--fg-selected));
    }

    .context-menu-item:disabled {
      opacity: 0.42;
      cursor: default;
    }

    .context-menu-sep {
      height: 1px;
      margin: 4px 0;
      background: var(--border);
    }

    .modal-backdrop {
      display: none;
      position: fixed;
      inset: 0;
      z-index: 1100;
      background: rgba(0, 0, 0, 0.55);
      align-items: center;
      justify-content: center;
      padding: 16px;
    }

    .modal-backdrop.visible {
      display: flex;
    }

    .modal-dialog {
      width: 100%;
      max-width: 500px;
      background: var(--bg-sidebar);
      color: var(--fg);
      border: 1px solid var(--border);
      border-radius: 6px;
      box-shadow: 0 12px 32px rgba(0, 0, 0, 0.55);
      overflow: hidden;
      display: flex;
      flex-direction: column;
    }

    .modal-header {
      padding: 10px 14px;
      background: var(--bg-header);
      border-bottom: 1px solid var(--border);
      font-weight: 600;
      font-size: 13px;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }

    .modal-body {
      padding: 12px 14px;
      display: flex;
      flex-direction: column;
      gap: 10px;
      font-size: 12px;
      max-height: 70vh;
      overflow-y: auto;
    }

    .modal-summary {
      padding: 7px 10px;
      background: var(--bg);
      border: 1px solid var(--border);
      border-radius: 4px;
      font-size: 12px;
      line-height: 1.4;
    }

    .modal-summary code {
      font-family: var(--vscode-editor-font-family, monospace);
      color: #6897bb;
    }

    .reset-options {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .reset-option {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      padding: 7px 9px;
      border: 1px solid var(--border);
      border-radius: 4px;
      background: var(--bg);
      cursor: pointer;
    }

    .reset-option:hover {
      border-color: var(--focus-border);
    }

    .reset-option input[type="radio"] {
      margin-top: 2px;
    }

    .reset-option-title {
      font-weight: 600;
      margin-bottom: 2px;
    }

    .reset-option-desc {
      color: var(--fg-muted);
      font-size: 11px;
    }

    .modal-warning {
      display: none;
      padding: 7px 10px;
      border-radius: 4px;
      background: rgba(204, 167, 0, 0.16);
      border: 1px solid rgba(204, 167, 0, 0.5);
      color: var(--fg);
      font-size: 11.5px;
    }

    .modal-warning.visible {
      display: block;
    }

    .modal-warning.danger {
      background: rgba(241, 76, 76, 0.16);
      border-color: rgba(241, 76, 76, 0.55);
      color: #ff9c9c;
    }

    .modal-error {
      display: none;
      padding: 7px 10px;
      border-radius: 4px;
      background: rgba(241, 76, 76, 0.16);
      border: 1px solid rgba(241, 76, 76, 0.55);
      color: #ff9c9c;
      font-size: 12px;
    }

    .modal-error.visible {
      display: block;
    }

    .squash-textarea {
      width: 100%;
      min-height: 120px;
      resize: vertical;
      padding: 8px;
      border-radius: 4px;
      border: 1px solid var(--input-border);
      background: var(--input-bg);
      color: var(--input-fg);
      font-family: var(--vscode-editor-font-family, monospace);
      font-size: 12px;
      line-height: 1.4;
      box-sizing: border-box;
    }

    .squash-textarea:focus {
      outline: 1px solid var(--focus-border);
      border-color: var(--focus-border);
    }

    .modal-checkbox {
      display: flex;
      align-items: center;
      gap: 7px;
      font-size: 12px;
      cursor: pointer;
    }

    .modal-footer {
      padding: 10px 14px;
      border-top: 1px solid var(--border);
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      background: var(--bg-header);
    }

    .modal-field {
      display: flex;
      flex-direction: column;
      gap: 5px;
    }

    .modal-field-label {
      font-weight: 600;
      font-size: 11.5px;
      color: var(--fg-muted);
    }

    .modal-select {
      width: 100%;
      padding: 5px 8px;
      border-radius: 4px;
      border: 1px solid var(--input-border);
      background: var(--input-bg);
      color: var(--input-fg);
      font-size: 12px;
    }

    .modal-input {
      width: 100%;
      box-sizing: border-box;
      padding: 5px 8px;
      border-radius: 4px;
      border: 1px solid var(--input-border);
      background: var(--input-bg);
      color: var(--input-fg);
      font-size: 12px;
    }

    .revert-commit-list {
      margin: 0;
      padding-left: 18px;
      display: flex;
      flex-direction: column;
      gap: 3px;
      max-height: 110px;
      overflow-y: auto;
    }

    body {
      display: flex;
      flex-direction: column;
    }

    .view-tabs {
      display: flex;
      align-items: flex-end;
      gap: 2px;
      height: 34px;
      padding: 0 8px;
      flex-shrink: 0;
      background: var(--bg-sidebar);
      border-bottom: 1px solid var(--border);
    }

    .view-tab {
      height: 29px;
      min-width: 88px;
      margin-bottom: -1px;
      border: 1px solid transparent;
      border-bottom: 0;
      border-radius: 4px 4px 0 0;
      background: transparent;
      color: var(--fg-muted);
      font: inherit;
      font-size: 12.5px;
      padding: 0 16px;
      cursor: pointer;
    }

    .view-tab:hover {
      color: var(--fg);
      background: var(--bg-hover);
    }

    .view-tab.active {
      color: var(--fg);
      font-weight: 600;
      background: var(--bg);
      border-color: var(--border);
      box-shadow: inset 0 2px 0 var(--focus-border);
    }

    /* Both pages stay laid out so scroll positions and inputs survive switching. */
    .view-pages {
      position: relative;
      flex: 1;
      min-height: 0;
    }

    .view-page {
      position: absolute;
      inset: 0;
      visibility: hidden;
    }

    .view-page.active {
      visibility: visible;
    }
${commitStyles}  </style>
</head>
<body data-tab="log">
  <div class="view-tabs" role="tablist">
    <button id="tabLogBtn" class="view-tab active" type="button" role="tab">Log</button>
    <button id="tabCommitBtn" class="view-tab" type="button" role="tab">Commit <span id="commitCount"></span></button>
  </div>
  <div class="view-pages">
  <div id="commitTab" class="view-page">${commitBody}</div>
  <div id="logTab" class="view-page active">
  <div class="app">
    <div id="errorBanner" class="error-banner" role="alert">
      <span id="errorText"></span>
      <button id="dismissErrorBtn" class="btn" type="button">Dismiss</button>
    </div>

    <div id="rebaseBanner" class="rebase-banner" role="status">
      <span><strong>Rebase in progress</strong> — Resolve any conflicts and stage changes, then continue or abort.</span>
      <div class="rebase-banner-actions">
        <button id="continueRebaseBtn" class="btn btn-primary" type="button">Continue Rebase</button>
        <button id="abortRebaseBtn" class="btn btn-danger" type="button">Abort Rebase</button>
      </div>
    </div>

    <div id="revertBanner" class="rebase-banner" role="status">
      <span><strong>Revert in progress</strong> — Resolve any conflicts and stage changes, then continue or abort.</span>
      <div class="rebase-banner-actions">
        <button id="continueRevertBtn" class="btn btn-primary" type="button">Continue Revert</button>
        <button id="abortRevertBtn" class="btn btn-danger" type="button">Abort Revert</button>
      </div>
    </div>

    <main class="workspace">
      <aside id="leftPane" class="pane pane-left">
        <div class="pane-toolbar">
          <div class="search-box search-box-left">
            <span class="search-icon" aria-hidden="true">
              <svg width="13" height="13" viewBox="0 0 16 16" fill="currentColor"><path d="M11.742 10.344a6.5 6.5 0 1 0-1.397 1.398h-.001l3.85 3.85a1 1 0 0 0 1.415-1.414l-3.85-3.85zm-5.242.656a5 5 0 1 1 0-10 5 5 0 0 1 0 10z"/></svg>
            </span>
            <input id="refsSearchInput" type="search" placeholder="Branch or tag" />
          </div>
        </div>
        <div id="refsTree" class="refs-tree"></div>
      </aside>

      <div id="splitterLeft" class="splitter" data-splitter="left"></div>

      <section id="centerPane" class="pane pane-center">
        <div class="pane-toolbar">
          <div class="search-box search-box-center">
            <span class="search-icon" aria-hidden="true">
              <svg width="13" height="13" viewBox="0 0 16 16" fill="currentColor"><path d="M11.742 10.344a6.5 6.5 0 1 0-1.397 1.398h-.001l3.85 3.85a1 1 0 0 0 1.415-1.414l-3.85-3.85zm-5.242.656a5 5 0 1 1 0-10 5 5 0 0 1 0 10z"/></svg>
            </span>
            <input id="searchInput" type="search" placeholder="Text or hash" />
            <button id="regexToggleBtn" class="search-inline-btn" type="button" title="Use Regular Expression">.*</button>
            <button id="caseToggleBtn" class="search-inline-btn" type="button" title="Match Case">Cc</button>
          </div>

          <div id="branchFilterWrap" class="filter-dropdown-wrap">
            <button id="branchFilterBtn" class="filter-pill-btn" type="button" title="Filter by branch or tag">
              <span class="filter-pill-prefix">Branch:</span>
              <span id="branchFilterLabel" class="filter-pill-value">All</span>
              <span id="branchFilterClear" class="filter-pill-clear" title="Clear branch filter">&times;</span>
              <span class="filter-pill-caret">&#9662;</span>
            </button>
            <div id="branchDropdown" class="filter-dropdown" role="dialog" aria-label="Branch filter">
              <div class="filter-dropdown-search-wrap">
                <input id="branchDropdownSearch" class="filter-dropdown-search" type="search" placeholder="Filter branches & tags..." />
              </div>
              <div id="branchDropdownList" class="filter-dropdown-list"></div>
            </div>
          </div>

          <div id="authorFilterWrap" class="filter-dropdown-wrap">
            <button id="authorFilterBtn" class="filter-pill-btn" type="button" title="Filter by author / user">
              <span class="filter-pill-prefix">User:</span>
              <span id="authorFilterLabel" class="filter-pill-value">All</span>
              <span id="authorFilterClear" class="filter-pill-clear" title="Clear user filter">&times;</span>
              <span class="filter-pill-caret">&#9662;</span>
            </button>
            <div id="authorDropdown" class="filter-dropdown" role="dialog" aria-label="User filter">
              <div class="filter-dropdown-search-wrap">
                <input id="authorDropdownInput" class="filter-dropdown-search" type="search" placeholder="Type author name or email..." />
              </div>
              <div id="authorDropdownList" class="filter-dropdown-list"></div>
            </div>
          </div>

          <div id="dateFilterWrap" class="filter-dropdown-wrap">
            <button id="dateFilterBtn" class="filter-pill-btn" type="button" title="Filter by commit date">
              <span class="filter-pill-prefix">Date:</span>
              <span id="dateFilterLabel" class="filter-pill-value">All</span>
              <span id="dateFilterClear" class="filter-pill-clear" title="Clear date filter">&times;</span>
              <span class="filter-pill-caret">&#9662;</span>
            </button>
            <div id="dateDropdown" class="filter-dropdown" role="dialog" aria-label="Date filter" style="width: 190px;">
              <div id="dateDropdownList" class="filter-dropdown-list">
                <div class="dropdown-item selected" data-date-value="" data-date-label="All"><span class="dropdown-item-main">All</span></div>
                <div class="dropdown-item" data-date-value="24 hours ago" data-date-label="Last 24 hours"><span class="dropdown-item-main">Last 24 hours</span></div>
                <div class="dropdown-item" data-date-value="7 days ago" data-date-label="Last 7 days"><span class="dropdown-item-main">Last 7 days</span></div>
                <div class="dropdown-item" data-date-value="30 days ago" data-date-label="Last 30 days"><span class="dropdown-item-main">Last 30 days</span></div>
              </div>
            </div>
          </div>

          <span id="selectionBadge" class="selection-badge" style="display: none;"></span>
          <div class="toolbar-spacer"></div>
          <select id="repoSelect" class="toolbar-select" title="Repository" style="display: none;"></select>
          <button id="refreshBtn" class="icon-btn" type="button" title="Refresh GitRabby">
            <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M13.451 5.609l-.579-.939-1.068.812-.076.094c-.335.415-.927 1.341-1.124 2.876l-.021.165.033.163.071.345c0 1.654-1.346 3-3 3-.795 0-1.545-.311-2.107-.868l-.53.53c.704.702 1.644 1.088 2.637 1.088 2.068 0 3.75-1.682 3.75-3.75 0-.89-.313-1.708-.835-2.349l1.029-.782c.485.819.766 1.773.766 2.796 0 3.038-2.462 5.5-5.5 5.5S2 11.788 2 8.75c0-2.695 1.937-4.94 4.5-5.409V1.5l3 2.25-3 2.25V4.122C4.397 4.55 2.75 6.453 2.75 8.75c0 2.623 2.127 4.75 4.75 4.75s4.75-2.127 4.75-4.75c0-1.16-.416-2.223-1.106-3.048l.307-.093z"/></svg>
          </button>
        </div>
        <div id="logList" class="log-list" tabindex="0" role="listbox" aria-label="Commit history"></div>
        <div id="logFooter" class="log-footer" style="display: none;"></div>
      </section>

      <div id="splitterRight" class="splitter" data-splitter="right"></div>

      <aside id="rightPane" class="pane pane-right">
        <div class="pane-toolbar">
          <button id="rightDiffBtn" class="icon-btn" type="button" title="Show Diff" disabled>
            <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M2 2.5A1.5 1.5 0 0 1 3.5 1h9A1.5 1.5 0 0 1 14 2.5v11a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 2 13.5v-11zM3.5 2a.5.5 0 0 0-.5.5v11a.5.5 0 0 0 .5.5h4V2h-4zm5 0v12h4a.5.5 0 0 0 .5-.5v-11a.5.5 0 0 0-.5-.5h-4z"/></svg>
          </button>
          <button id="rightJumpBtn" class="icon-btn" type="button" title="Jump to Source (F4)" disabled>
            <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M4.5 3A1.5 1.5 0 0 0 3 4.5v7A1.5 1.5 0 0 0 4.5 13h7a1.5 1.5 0 0 0 1.5-1.5V8.5a.5.5 0 0 1 1 0v3A2.5 2.5 0 0 1 11.5 14h-7A2.5 2.5 0 0 1 2 11.5v-7A2.5 2.5 0 0 1 4.5 2h3a.5.5 0 0 1 0 1h-3z"/><path d="M9.5 2a.5.5 0 0 0 0 1h2.793L7.146 8.146a.5.5 0 1 0 .708.708L13 3.707V6.5a.5.5 0 0 0 1 0v-4a.5.5 0 0 0-.5-.5h-4z"/></svg>
          </button>
          <button id="viewTreeBtn" class="icon-btn active" type="button" title="Group by Directory (Tree)">
            <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M1.75 2A1.75 1.75 0 0 0 0 3.75v8.5C0 13.216.784 14 1.75 14h12.5A1.75 1.75 0 0 0 16 12.25v-6.5A1.75 1.75 0 0 0 14.25 4H7.5L6.293 2.793A1 1 0 0 0 5.586 2.5H1.75z"/></svg>
          </button>
          <button id="viewFlatBtn" class="icon-btn" type="button" title="Flat File List">
            <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M2 4a.5.5 0 0 1 .5-.5h11a.5.5 0 0 1 0 1h-11A.5.5 0 0 1 2 4zm0 4a.5.5 0 0 1 .5-.5h11a.5.5 0 0 1 0 1h-11A.5.5 0 0 1 2 8zm0 4a.5.5 0 0 1 .5-.5h11a.5.5 0 0 1 0 1h-11a.5.5 0 0 1-.5-.5z"/></svg>
          </button>
          <div id="parentCompareWrap" class="parent-compare" style="display: none;">
            <select id="parentSelect" class="toolbar-select" title="Compare with merge parent"></select>
          </div>
          <div class="toolbar-spacer"></div>
          <span id="filesCountLabel" style="font-size:11px;color:var(--fg-muted);padding-right:4px;">0 files</span>
        </div>
        <div id="filesList" class="files-list" tabindex="0" role="listbox" aria-label="Changed files"></div>
        <div id="splitterDetails" class="splitter-horizontal" data-splitter="details"></div>
        <div id="detailsHeader" class="details-header">
          <div class="empty-state">Select a commit to inspect details and changed files.</div>
        </div>
      </aside>
    </main>
  </div>

  <div id="commitContextMenu" class="context-menu" role="menu">
    <button id="ctxCompareLocalBtn" class="context-menu-item" type="button" role="menuitem">Compare with Local</button>
    <div class="context-menu-sep"></div>
    <button id="ctxResetBtn" class="context-menu-item" type="button" role="menuitem">Reset Current Branch to Here...</button>
    <button id="ctxSquashBtn" class="context-menu-item" type="button" role="menuitem">Squash Commits...</button>
    <button id="ctxRevertBtn" class="context-menu-item" type="button" role="menuitem">Revert Commit...</button>
    <button id="ctxDropBtn" class="context-menu-item" type="button" role="menuitem">Drop Commit...</button>
    <div class="context-menu-sep"></div>
    <button id="ctxCopyHashBtn" class="context-menu-item" type="button" role="menuitem">Copy Revision Number</button>
    <div class="context-menu-sep"></div>
    <button id="ctxTagBtn" class="context-menu-item" type="button" role="menuitem">New Tag...</button>
  </div>

  <div id="refContextMenu" class="context-menu" role="menu">
    <button id="ctxRefCheckoutBtn" class="context-menu-item" type="button" role="menuitem">Checkout</button>
    <button id="ctxRefRenameBtn" class="context-menu-item" type="button" role="menuitem">Rename...</button>
  </div>

  <div id="fileContextMenu" class="context-menu" role="menu">
    <button id="ctxFileJumpBtn" class="context-menu-item" type="button" role="menuitem">
      <span>Jump to Source</span><span style="opacity:0.65;margin-left:16px;">F4</span>
    </button>
    <button id="ctxFileDiffBtn" class="context-menu-item" type="button" role="menuitem">Show Diff</button>
  </div>

  <div id="tagModal" class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="tagModalTitle">
    <div class="modal-dialog">
      <div class="modal-header">
        <span id="tagModalTitle">New Tag</span>
      </div>
      <div class="modal-body">
        <div id="tagSummary" class="modal-summary"></div>
        <label class="modal-field">
          <span class="modal-field-label">Tag name</span>
          <input id="tagNameInput" class="modal-input" type="text" spellcheck="false" autocomplete="off" />
        </label>
        <div id="tagError" class="modal-error"></div>
      </div>
      <div class="modal-footer">
        <button id="tagCancelBtn" class="btn" type="button">Cancel</button>
        <button id="tagConfirmBtn" class="btn btn-primary" type="button">Create</button>
      </div>
    </div>
  </div>

  <div id="resetModal" class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="resetModalTitle">
    <div class="modal-dialog">
      <div class="modal-header">
        <span id="resetModalTitle">Reset Current Branch to Here</span>
      </div>
      <div class="modal-body">
        <div id="resetSummary" class="modal-summary"></div>
        <div class="reset-options">
          <label class="reset-option">
            <input type="radio" name="resetMode" value="soft" />
            <div>
              <div class="reset-option-title">Soft</div>
              <div class="reset-option-desc">Files won't change, differences will be staged for commit</div>
            </div>
          </label>
          <label class="reset-option">
            <input type="radio" name="resetMode" value="mixed" checked />
            <div>
              <div class="reset-option-title">Mixed</div>
              <div class="reset-option-desc">Files won't change, differences won't be staged</div>
            </div>
          </label>
          <label class="reset-option">
            <input type="radio" name="resetMode" value="hard" />
            <div>
              <div class="reset-option-title">Hard</div>
              <div class="reset-option-desc">Files will be reverted to the state of the selected commit (WARNING: discards local changes!)</div>
            </div>
          </label>
        </div>
        <div id="resetHardWarning" class="modal-warning danger">
          Warning: Your working tree has uncommitted changes. Hard reset will permanently discard them!
        </div>
      </div>
      <div class="modal-footer">
        <button id="resetCancelBtn" class="btn" type="button">Cancel</button>
        <button id="resetConfirmBtn" class="btn btn-primary" type="button">Reset</button>
      </div>
    </div>
  </div>

  <div id="squashModal" class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="squashModalTitle">
    <div class="modal-dialog">
      <div class="modal-header">
        <span id="squashModalTitle">Squash Commits</span>
      </div>
      <div class="modal-body">
        <div id="squashSummary" class="modal-summary"></div>
        <div id="squashPushedWarning" class="modal-warning">
          Already pushed to remote — force push will be needed after squashing.
        </div>
        <div id="squashError" class="modal-error"></div>
        <textarea id="squashMessageInput" class="squash-textarea" placeholder="Commit message..."></textarea>
        <label class="modal-checkbox">
          <input id="squashAutostashCheck" type="checkbox" />
          <span>Auto-stash local changes</span>
        </label>
      </div>
      <div class="modal-footer">
        <button id="squashCancelBtn" class="btn" type="button">Cancel</button>
        <button id="squashConfirmBtn" class="btn btn-primary" type="button">Squash</button>
      </div>
    </div>
  </div>

  <div id="revertModal" class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="revertModalTitle">
    <div class="modal-dialog">
      <div class="modal-header">
        <span id="revertModalTitle">Revert Commit</span>
      </div>
      <div class="modal-body">
        <div id="revertSummary" class="modal-summary"></div>
        <div id="revertMainlineField" class="modal-field" style="display: none;">
          <label class="modal-field-label" for="revertMainlineSelect">Mainline parent (-m)</label>
          <select id="revertMainlineSelect" class="modal-select"></select>
        </div>
        <div id="revertDirtyWarning" class="modal-warning">
          Working tree has uncommitted local changes. Revert may fail if those files are modified.
        </div>
        <div id="revertError" class="modal-error"></div>
        <label class="modal-checkbox">
          <input id="revertNoCommitCheck" type="checkbox" />
          <span>Stage changes without committing (--no-commit)</span>
        </label>
      </div>
      <div class="modal-footer">
        <button id="revertCancelBtn" class="btn" type="button">Cancel</button>
        <button id="revertConfirmBtn" class="btn btn-primary" type="button">Revert</button>
      </div>
    </div>
  </div>

  <div id="dropModal" class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="dropModalTitle">
    <div class="modal-dialog">
      <div class="modal-header">
        <span id="dropModalTitle">Drop Commit</span>
      </div>
      <div class="modal-body">
        <div id="dropSummary" class="modal-summary"></div>
        <div id="dropPushedWarning" class="modal-warning">
          Already pushed to remote — force push will be needed after dropping.
        </div>
        <div id="dropError" class="modal-error"></div>
        <label class="modal-checkbox">
          <input id="dropAutostashCheck" type="checkbox" />
          <span>Auto-stash local changes</span>
        </label>
      </div>
      <div class="modal-footer">
        <button id="dropCancelBtn" class="btn" type="button">Cancel</button>
        <button id="dropConfirmBtn" class="btn btn-danger" type="button">Drop</button>
      </div>
    </div>
  </div>

  </div>
  </div>

  <script nonce="${nonce}">
    (function () {
      const vscode = typeof acquireVsCodeApi === 'function'
        ? acquireVsCodeApi()
        : { postMessage: function () {} };

      function showTab(name) {
        document.body.dataset.tab = name;
        for (const tab of ['log', 'commit']) {
          const title = tab === 'log' ? 'Log' : 'Commit';
          document.getElementById(tab + 'Tab').classList.toggle('active', tab === name);
          document.getElementById('tab' + title + 'Btn').classList.toggle('active', tab === name);
        }
      }
      document.getElementById('tabLogBtn').addEventListener('click', () => showTab('log'));
      document.getElementById('tabCommitBtn').addEventListener('click', () => showTab('commit'));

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
        collapsedGroups: { remote: true, tag: true, local: false, head: false },
        collapsedRefFolders: {},
        autoExpandedHead: false,
        authors: [],
        currentUser: {},
        branchDropdownSearch: '',
        authorDropdownQuery: '',
        commits: [],
        layout: [],
        limited: false,
        selectedOid: null,
        selectedOids: [],
        lastAnchorIndex: -1,
        selectedCommitIndex: -1,
        rebaseInProgress: false,
        revertInProgress: false,
        resetInspection: null,
        tagTargetOid: null,
        squashInspection: null,
        revertInspection: null,
        dropInspection: null,
        filter: { search: '', regex: false, matchCase: false, since: '', sinceLabel: 'All', refs: [], author: '' },
        details: null,
        multiDetails: null,
        localCompareOid: null,
        pendingRevealOid: null,
        refMenuTarget: null,
        revealRetried: false,
        changes: [],
        activeParentOid: undefined,
        filesViewMode: 'tree',
        collapsedDirs: {},
        selectedFileIndex: -1
      };

      const el = {
        repoSelect: document.getElementById('repoSelect'),
        searchInput: document.getElementById('searchInput'),
        regexToggleBtn: document.getElementById('regexToggleBtn'),
        caseToggleBtn: document.getElementById('caseToggleBtn'),
        branchFilterWrap: document.getElementById('branchFilterWrap'),
        branchFilterBtn: document.getElementById('branchFilterBtn'),
        branchFilterLabel: document.getElementById('branchFilterLabel'),
        branchFilterClear: document.getElementById('branchFilterClear'),
        branchDropdown: document.getElementById('branchDropdown'),
        branchDropdownSearch: document.getElementById('branchDropdownSearch'),
        branchDropdownList: document.getElementById('branchDropdownList'),
        authorFilterWrap: document.getElementById('authorFilterWrap'),
        authorFilterBtn: document.getElementById('authorFilterBtn'),
        authorFilterLabel: document.getElementById('authorFilterLabel'),
        authorFilterClear: document.getElementById('authorFilterClear'),
        authorDropdown: document.getElementById('authorDropdown'),
        authorDropdownInput: document.getElementById('authorDropdownInput'),
        authorDropdownList: document.getElementById('authorDropdownList'),
        dateFilterWrap: document.getElementById('dateFilterWrap'),
        dateFilterBtn: document.getElementById('dateFilterBtn'),
        dateFilterLabel: document.getElementById('dateFilterLabel'),
        dateFilterClear: document.getElementById('dateFilterClear'),
        dateDropdown: document.getElementById('dateDropdown'),
        dateDropdownList: document.getElementById('dateDropdownList'),
        refreshBtn: document.getElementById('refreshBtn'),
        selectionBadge: document.getElementById('selectionBadge'),
        errorBanner: document.getElementById('errorBanner'),
        errorText: document.getElementById('errorText'),
        dismissErrorBtn: document.getElementById('dismissErrorBtn'),
        rebaseBanner: document.getElementById('rebaseBanner'),
        continueRebaseBtn: document.getElementById('continueRebaseBtn'),
        abortRebaseBtn: document.getElementById('abortRebaseBtn'),
        revertBanner: document.getElementById('revertBanner'),
        continueRevertBtn: document.getElementById('continueRevertBtn'),
        abortRevertBtn: document.getElementById('abortRevertBtn'),
        commitContextMenu: document.getElementById('commitContextMenu'),
        ctxResetBtn: document.getElementById('ctxResetBtn'),
        ctxTagBtn: document.getElementById('ctxTagBtn'),
        ctxCompareLocalBtn: document.getElementById('ctxCompareLocalBtn'),
        tagModal: document.getElementById('tagModal'),
        tagSummary: document.getElementById('tagSummary'),
        tagNameInput: document.getElementById('tagNameInput'),
        tagError: document.getElementById('tagError'),
        tagCancelBtn: document.getElementById('tagCancelBtn'),
        tagConfirmBtn: document.getElementById('tagConfirmBtn'),
        ctxSquashBtn: document.getElementById('ctxSquashBtn'),
        ctxRevertBtn: document.getElementById('ctxRevertBtn'),
        ctxDropBtn: document.getElementById('ctxDropBtn'),
        ctxCopyHashBtn: document.getElementById('ctxCopyHashBtn'),
        fileContextMenu: document.getElementById('fileContextMenu'),
        refContextMenu: document.getElementById('refContextMenu'),
        ctxRefCheckoutBtn: document.getElementById('ctxRefCheckoutBtn'),
        ctxRefRenameBtn: document.getElementById('ctxRefRenameBtn'),
        ctxFileJumpBtn: document.getElementById('ctxFileJumpBtn'),
        ctxFileDiffBtn: document.getElementById('ctxFileDiffBtn'),
        resetModal: document.getElementById('resetModal'),
        resetSummary: document.getElementById('resetSummary'),
        resetHardWarning: document.getElementById('resetHardWarning'),
        resetCancelBtn: document.getElementById('resetCancelBtn'),
        resetConfirmBtn: document.getElementById('resetConfirmBtn'),
        squashModal: document.getElementById('squashModal'),
        squashSummary: document.getElementById('squashSummary'),
        squashPushedWarning: document.getElementById('squashPushedWarning'),
        squashError: document.getElementById('squashError'),
        squashMessageInput: document.getElementById('squashMessageInput'),
        squashAutostashCheck: document.getElementById('squashAutostashCheck'),
        squashCancelBtn: document.getElementById('squashCancelBtn'),
        squashConfirmBtn: document.getElementById('squashConfirmBtn'),
        revertModal: document.getElementById('revertModal'),
        revertSummary: document.getElementById('revertSummary'),
        revertMainlineField: document.getElementById('revertMainlineField'),
        revertMainlineSelect: document.getElementById('revertMainlineSelect'),
        revertDirtyWarning: document.getElementById('revertDirtyWarning'),
        revertError: document.getElementById('revertError'),
        revertNoCommitCheck: document.getElementById('revertNoCommitCheck'),
        revertCancelBtn: document.getElementById('revertCancelBtn'),
        revertConfirmBtn: document.getElementById('revertConfirmBtn'),
        dropModal: document.getElementById('dropModal'),
        dropModalTitle: document.getElementById('dropModalTitle'),
        dropSummary: document.getElementById('dropSummary'),
        dropPushedWarning: document.getElementById('dropPushedWarning'),
        dropError: document.getElementById('dropError'),
        dropAutostashCheck: document.getElementById('dropAutostashCheck'),
        dropCancelBtn: document.getElementById('dropCancelBtn'),
        dropConfirmBtn: document.getElementById('dropConfirmBtn'),
        refsSearchInput: document.getElementById('refsSearchInput'),
        refsTree: document.getElementById('refsTree'),
        logList: document.getElementById('logList'),
        logFooter: document.getElementById('logFooter'),
        detailsHeader: document.getElementById('detailsHeader'),
        filesCountLabel: document.getElementById('filesCountLabel'),
        rightDiffBtn: document.getElementById('rightDiffBtn'),
        rightJumpBtn: document.getElementById('rightJumpBtn'),
        parentCompareWrap: document.getElementById('parentCompareWrap'),
        parentSelect: document.getElementById('parentSelect'),
        viewTreeBtn: document.getElementById('viewTreeBtn'),
        viewFlatBtn: document.getElementById('viewFlatBtn'),
        filesList: document.getElementById('filesList'),
        leftPane: document.getElementById('leftPane'),
        rightPane: document.getElementById('rightPane'),
        splitterLeft: document.getElementById('splitterLeft'),
        splitterRight: document.getElementById('splitterRight'),
        splitterDetails: document.getElementById('splitterDetails')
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

      // Selects a commit requested from outside (e.g. from Git Blame).
      function applyReveal() {
        const oid = state.pendingRevealOid;
        if (!oid) return;
        const index = state.commits.findIndex((c) => c.oid === oid);
        if (index >= 0) {
          state.pendingRevealOid = null;
          state.revealRetried = false;
          selectCommitByIndex(index);
          return;
        }
        if (!state.revealRetried && state.activeRepoId) {
          // Not in the loaded page or hidden by a filter: drop the filters and
          // load the deepest history once before giving up.
          state.revealRetried = true;
          state.filter.search = '';
          state.filter.since = '';
          state.filter.sinceLabel = 'All';
          state.filter.refs = [];
          state.filter.author = '';
          el.searchInput.value = '';
          updateFilterPills();
          vscode.postMessage({
            type: 'loadLog',
            repoId: state.activeRepoId,
            filter: { search: '', regex: state.filter.regex, matchCase: state.filter.matchCase, since: '', refs: [], author: '', limit: 20000 }
          });
          return;
        }
        state.pendingRevealOid = null;
        state.revealRetried = false;
        showError('Commit ' + oid.slice(0, 7) + ' was not found in this repository history.');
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
          filter: {
            search: state.filter.search,
            regex: state.filter.regex,
            matchCase: state.filter.matchCase,
            since: state.filter.since,
            refs: state.filter.refs.slice(),
            author: state.filter.author
          }
        });
      }

      function shortRefName(fullRef) {
        if (fullRef === 'HEAD') return 'HEAD';
        return fullRef.replace(/^refs\\/(heads|remotes|tags)\\//, '');
      }

      function updateFilterPills() {
        const refs = state.filter.refs || [];
        if (refs.length === 0) {
          el.branchFilterLabel.textContent = 'All';
          el.branchFilterBtn.classList.remove('active');
        } else if (refs.length === 1) {
          el.branchFilterLabel.textContent = shortRefName(refs[0]);
          el.branchFilterBtn.classList.add('active');
        } else {
          el.branchFilterLabel.textContent = refs.length + ' selected';
          el.branchFilterBtn.classList.add('active');
        }

        const author = (state.filter.author || '').trim();
        if (!author) {
          el.authorFilterLabel.textContent = 'All';
          el.authorFilterBtn.classList.remove('active');
        } else {
          const matched = state.authors.find((a) => a.email === author || a.name === author);
          el.authorFilterLabel.textContent = matched ? matched.name : author;
          el.authorFilterBtn.classList.add('active');
        }

        const since = (state.filter.since || '').trim();
        if (!since) {
          el.dateFilterLabel.textContent = 'All';
          el.dateFilterBtn.classList.remove('active');
        } else {
          el.dateFilterLabel.textContent = state.filter.sinceLabel || since;
          el.dateFilterBtn.classList.add('active');
        }
      }

      function closeDropdowns() {
        el.branchDropdown.classList.remove('open');
        el.authorDropdown.classList.remove('open');
        el.dateDropdown.classList.remove('open');
      }

      function toggleDropdown(which) {
        const target =
          which === 'branch'
            ? el.branchDropdown
            : which === 'author'
              ? el.authorDropdown
              : el.dateDropdown;
        const isOpen = target.classList.contains('open');
        closeDropdowns();
        hideContextMenu();
        if (!isOpen) {
          target.classList.add('open');
          if (which === 'branch') {
            renderBranchDropdown();
            el.branchDropdownSearch.focus();
          } else if (which === 'author') {
            el.authorDropdownInput.value = state.authorDropdownQuery;
            renderAuthorDropdown();
            el.authorDropdownInput.focus();
          }
        }
      }

      function renderBranchDropdown() {
        const snap = state.refsSnapshot;
        const q = (state.branchDropdownSearch || '').trim().toLowerCase();
        const selected = new Set(state.filter.refs || []);
        let html = '';

        html += '<div class="dropdown-item' + (selected.size === 0 ? ' selected' : '') + '" data-branch-action="all">' +
          '<span class="dropdown-item-check">' + (selected.size === 0 ? '&#10003;' : '') + '</span>' +
          '<span class="dropdown-item-main">All Branches</span></div>';

        const headSelected = selected.has('HEAD');
        const headLabel = snap && snap.headRef ? 'HEAD (' + shortRefName(snap.headRef) + ')' : 'HEAD (Current)';
        html += '<div class="dropdown-item' + (headSelected ? ' selected' : '') + '" data-branch-ref="HEAD">' +
          '<span class="dropdown-item-check">' + (headSelected ? '&#10003;' : '') + '</span>' +
          '<span class="dropdown-item-main">' + escapeHtml(headLabel) + '</span></div>';

        if (snap && Array.isArray(snap.refs)) {
          const groups = [
            { label: 'Local', items: snap.refs.filter((r) => r.kind === 'local') },
            { label: 'Remote', items: snap.refs.filter((r) => r.kind === 'remote') },
            { label: 'Tags', items: snap.refs.filter((r) => r.kind === 'tag') }
          ];

          for (const group of groups) {
            const filtered = q
              ? group.items.filter((r) => r.name.toLowerCase().includes(q))
              : group.items;
            if (!filtered.length) continue;
            html += '<div class="dropdown-divider"></div>';
            html += '<div class="dropdown-group-label">' + group.label + '</div>';
            for (const item of filtered) {
              const isSel = selected.has(item.fullName);
              html += '<div class="dropdown-item' + (isSel ? ' selected' : '') + '" data-branch-ref="' + escapeHtml(item.fullName) + '" title="' + escapeHtml(item.name) + '">' +
                '<span class="dropdown-item-check">' + (isSel ? '&#10003;' : '') + '</span>' +
                '<span class="dropdown-item-main">' + escapeHtml(item.name) + '</span></div>';
            }
          }
        }

        el.branchDropdownList.innerHTML = html;
      }

      function renderAuthorDropdown() {
        const q = (state.authorDropdownQuery || '').trim();
        const qLower = q.toLowerCase();
        const currentAuthor = (state.filter.author || '').trim();
        let html = '';

        html += '<div class="dropdown-item' + (!currentAuthor ? ' selected' : '') + '" data-author-action="all">' +
          '<span class="dropdown-item-main">All Users</span></div>';

        const meValue = state.currentUser && (state.currentUser.email || state.currentUser.name);
        if (meValue) {
          const meDisplay = state.currentUser.name
            ? 'me (' + state.currentUser.name + (state.currentUser.email ? ' <' + state.currentUser.email + '>' : '') + ')'
            : 'me (' + meValue + ')';
          if (!qLower || meDisplay.toLowerCase().includes(qLower) || 'me'.includes(qLower)) {
            const isMeSel = currentAuthor === meValue;
            html += '<div class="dropdown-item' + (isMeSel ? ' selected' : '') + '" data-author-value="' + escapeHtml(meValue) + '">' +
              '<span class="dropdown-item-main">' + escapeHtml(meDisplay) + '</span></div>';
          }
        }

        if (q) {
          html += '<div class="dropdown-item" data-author-value="' + escapeHtml(q) + '">' +
            '<span class="dropdown-item-main">Filter by "' + escapeHtml(q) + '"</span></div>';
        }

        const filteredAuthors = qLower
          ? state.authors.filter((a) => a.name.toLowerCase().includes(qLower) || a.email.toLowerCase().includes(qLower))
          : state.authors;

        if (filteredAuthors.length > 0) {
          html += '<div class="dropdown-divider"></div>';
          html += '<div class="dropdown-group-label">Authors</div>';
          for (const author of filteredAuthors) {
            const val = author.email || author.name;
            const isSel = currentAuthor === val || currentAuthor === author.name;
            html += '<div class="dropdown-item' + (isSel ? ' selected' : '') + '" data-author-value="' + escapeHtml(val) + '" title="' + escapeHtml(author.name + ' <' + author.email + '>') + '">' +
              '<span class="dropdown-item-main">' + escapeHtml(author.name) +
              (author.email ? '<span class="dropdown-item-sub">&lt;' + escapeHtml(author.email) + '&gt;</span>' : '') +
              '</span>' +
              '<span class="dropdown-item-count">' + author.commits + '</span></div>';
          }
        }

        el.authorDropdownList.innerHTML = html;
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

      const SVG_BRANCH = '<svg width="13" height="13" viewBox="0 0 16 16" fill="currentColor"><path fill-rule="evenodd" d="M11.75 2.5a.75.75 0 1 0 0 1.5.75.75 0 0 0 0-1.5zm-2.25.75a2.25 2.25 0 1 1 3 2.122V6A2.5 2.5 0 0 1 10 8.5H6a1 1 0 0 0-1 1v1.128a2.251 2.251 0 1 1-1.5 0V5.372a2.25 2.25 0 1 1 1.5 0v1.836A2.492 2.492 0 0 1 6 7h4a1 1 0 0 0 1-1v-.628A2.25 2.25 0 0 1 9.5 3.25zM4.25 12a.75.75 0 1 0 0 1.5.75.75 0 0 0 0-1.5zM3.5 3.25a.75.75 0 1 1 1.5 0 .75.75 0 0 1-1.5 0z"/></svg>';
      const SVG_TAG = '<svg width="12" height="12" viewBox="0 0 16 16" fill="currentColor"><path d="M2 2a1 1 0 0 1 1-1h4.586a1 1 0 0 1 .707.293l6.414 6.414a1 1 0 0 1 0 1.414l-4.586 4.586a1 1 0 0 1-1.414 0L2.293 8.293A1 1 0 0 1 2 7.586V2zm3.5 2a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z"/></svg>';
      const SVG_FOLDER = '<svg width="13" height="13" viewBox="0 0 16 16" fill="currentColor"><path d="M1.75 2.5A1.75 1.75 0 0 0 0 4.25v7.5C0 12.716.784 13.5 1.75 13.5h12.5A1.75 1.75 0 0 0 16 11.75v-6.5A1.75 1.75 0 0 0 14.25 3.5H7.5L6.293 2.293A1 1 0 0 0 5.586 2H1.75z"/></svg>';

      function buildRefFolderTree(items, groupKey) {
        const root = { dirs: new Map(), leaves: [] };
        for (const item of items) {
          const parts = item.name.split('/');
          let cursor = root;
          let acc = groupKey;
          for (let i = 0; i < parts.length - 1; i += 1) {
            const seg = parts[i];
            acc = acc + '/' + seg;
            if (!cursor.dirs.has(seg)) {
              cursor.dirs.set(seg, { name: seg, key: acc, dirs: new Map(), leaves: [] });
            }
            cursor = cursor.dirs.get(seg);
          }
          cursor.leaves.push({ leafName: parts[parts.length - 1], item });
        }
        return root;
      }

      function renderRefFolderNodes(node, depth, selectedRefs, isSearching, iconSvg) {
        let html = '';
        const sortedDirs = Array.from(node.dirs.values()).sort((a, b) => a.name.localeCompare(b.name));
        for (const dir of sortedDirs) {
          const collapsed = !isSearching && !!state.collapsedRefFolders[dir.key];
          const padLeft = 6 + depth * 13;
          html += '<div class="ref-row" data-ref-folder="' + escapeHtml(dir.key) + '" style="padding-left:' + padLeft + 'px">' +
            '<span class="ref-row-chevron">' + (collapsed ? '&#9656;' : '&#9662;') + '</span>' +
            '<span class="ref-row-icon">' + SVG_FOLDER + '</span>' +
            '<span class="ref-item-name">' + escapeHtml(dir.name) + '</span></div>';
          if (!collapsed) {
            html += renderRefFolderNodes(dir, depth + 1, selectedRefs, isSearching, iconSvg);
          }
        }
        const sortedLeaves = node.leaves.slice().sort((a, b) => {
          if (a.item.isCurrent && !b.item.isCurrent) return -1;
          if (!a.item.isCurrent && b.item.isCurrent) return 1;
          return a.leafName.localeCompare(b.leafName);
        });
        for (const leaf of sortedLeaves) {
          const isSel = selectedRefs.has(leaf.item.fullName);
          const padLeft = 6 + depth * 13 + 12;
          html += '<div class="ref-row' + (isSel ? ' selected' : '') + '" data-ref="' + escapeHtml(leaf.item.fullName) + '" title="' + escapeHtml(leaf.item.name) + '" style="padding-left:' + padLeft + 'px">' +
            (leaf.item.isCurrent ? '<span class="ref-head-star" title="Current HEAD">&#9733;</span>' : '<span class="ref-row-icon">' + iconSvg + '</span>') +
            '<span class="ref-item-name">' + escapeHtml(leaf.leafName) + '</span></div>';
        }
        return html;
      }

      function renderRefsTree() {
        const snap = state.refsSnapshot;
        if (!snap) {
          el.refsTree.innerHTML = '<div class="empty-state">No refs loaded</div>';
          return;
        }

        if (!state.autoExpandedHead && snap.headRef) {
          state.autoExpandedHead = true;
          const shortHead = snap.headRef.replace(/^refs\\/heads\\//, '');
          const segs = shortHead.split('/');
          let acc = 'local';
          for (let i = 0; i < segs.length - 1; i += 1) {
            acc = acc + '/' + segs[i];
            state.collapsedRefFolders[acc] = false;
          }
        }

        const q = state.refsSearch.trim().toLowerCase();
        const isSearching = q.length > 0;
        const selectedRefs = new Set(state.filter.refs || []);
        const allSelected = selectedRefs.size === 0;

        let html = '<div class="ref-row' + (allSelected ? ' selected' : '') + '" data-ref="" style="padding-left:10px;font-weight:500;">' +
          '<span class="ref-item-name">All Branches</span></div>';

        const headText = snap.detached
          ? 'HEAD (detached ' + (snap.headOid ? snap.headOid.slice(0, 7) : '') + ')'
          : 'HEAD (Current Branch)';
        if (!q || headText.toLowerCase().includes(q)) {
          const isSel = selectedRefs.has('HEAD');
          html += '<div class="ref-row' + (isSel ? ' selected' : '') + '" data-ref="HEAD" title="HEAD" style="padding-left:10px;">' +
            '<span class="ref-row-icon">' + SVG_BRANCH + '</span>' +
            '<span class="ref-item-name">' + escapeHtml(headText) + '</span></div>';
        }

        const groups = [
          { key: 'local', label: 'Local', items: snap.refs.filter((r) => r.kind === 'local'), icon: SVG_BRANCH },
          { key: 'remote', label: 'Remote', items: snap.refs.filter((r) => r.kind === 'remote'), icon: SVG_BRANCH },
          { key: 'tag', label: 'Tags', items: snap.refs.filter((r) => r.kind === 'tag'), icon: SVG_TAG }
        ];

        for (const group of groups) {
          const filtered = q
            ? group.items.filter((r) => r.name.toLowerCase().includes(q))
            : group.items;
          if (!filtered.length && isSearching) continue;
          const collapsed = !isSearching && !!state.collapsedGroups[group.key];
          html += '<div class="ref-row" data-group="' + group.key + '" style="padding-left:6px;font-weight:600;color:var(--fg-muted);">' +
            '<span class="ref-row-chevron">' + (collapsed ? '&#9656;' : '&#9662;') + '</span>' +
            '<span class="ref-item-name">' + group.label + '</span></div>';
          if (!collapsed) {
            const tree = buildRefFolderTree(filtered, group.key);
            html += renderRefFolderNodes(tree, 1, selectedRefs, isSearching, group.icon);
          }
        }

        el.refsTree.innerHTML = html;
      }

      function computeRowLanes(node) {
        let maxLane = node.lane || 0;
        for (const inc of node.incoming) {
          if (inc.lane > maxLane) maxLane = inc.lane;
        }
        for (const out of node.outgoing) {
          if (out.fromLane > maxLane) maxLane = out.fromLane;
          if (out.toLane > maxLane) maxLane = out.toLane;
        }
        return Math.max(4, maxLane + 1);
      }

      function renderRowSvg(node, rowLanes, isMerge, isSelected, isHead) {
        const svgWidth = rowLanes * LANE_WIDTH + 10;
        const midY = ROW_HEIGHT / 2;
        const cx = (lane) => 9 + lane * LANE_WIDTH;

        let straightPaths = '';
        let curvePaths = '';
        for (const inc of node.incoming) {
          const x = cx(inc.lane);
          straightPaths += '<line x1="' + x + '" y1="0" x2="' + x + '" y2="' + midY + '" stroke="' + laneColor(inc.color) + '" stroke-width="1.6" stroke-linecap="round" />';
        }
        for (const out of node.outgoing) {
          const x1 = cx(out.fromLane);
          const x2 = cx(out.toLane);
          const color = laneColor(out.color);
          if (x1 === x2) {
            straightPaths += '<line x1="' + x1 + '" y1="' + midY + '" x2="' + x2 + '" y2="' + ROW_HEIGHT + '" stroke="' + color + '" stroke-width="1.6" stroke-linecap="round" />';
          } else {
            const c1y = midY + 6;
            const c2y = ROW_HEIGHT - 6;
            curvePaths += '<path d="M ' + x1 + ' ' + midY + ' C ' + x1 + ' ' + c1y + ', ' + x2 + ' ' + c2y + ', ' + x2 + ' ' + ROW_HEIGHT + '" fill="none" stroke="' + color + '" stroke-width="1.6" />';
          }
        }

        const nodeX = cx(node.lane);
        const nodeColor = laneColor(node.color);
        const radius = isHead ? 4.2 : 3.1;
        const bgFill = isSelected ? 'var(--bg-selected)' : 'var(--bg)';
        const dot = isHead
          ? '<circle cx="' + nodeX + '" cy="' + midY + '" r="' + radius + '" fill="' + bgFill + '" stroke="' + nodeColor + '" stroke-width="2" />'
          : '<circle cx="' + nodeX + '" cy="' + midY + '" r="' + radius + '" fill="' + nodeColor + '" />';

        return '<svg style="display:block;flex-shrink:0" width="' + svgWidth + '" height="' + ROW_HEIGHT + '" viewBox="0 0 ' + svgWidth + ' ' + ROW_HEIGHT + '" preserveAspectRatio="xMinYMid meet">' + straightPaths + curvePaths + dot + '</svg>';
      }

      function formatRelativeDate(timestamp, fallbackDate) {
        if (!timestamp || timestamp <= 0) return fallbackDate || '';
        const nowSec = Math.floor(Date.now() / 1000);
        const diff = nowSec - timestamp;
        if (diff >= 0 && diff < 60) return 'Just now';
        if (diff >= 60 && diff < 3600) {
          const m = Math.floor(diff / 60);
          return m === 1 ? 'A minute ago' : m + ' minutes ago';
        }
        if (diff >= 3600 && diff < 21600) {
          const h = Math.floor(diff / 3600);
          return h === 1 ? '1 hour ago' : h + ' hours ago';
        }
        const d = new Date(timestamp * 1000);
        const now = new Date();
        const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
        const yesterdayStart = todayStart - 86400 * 1000;
        const timeStr = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        if (d.getTime() >= yesterdayStart && d.getTime() < todayStart) {
          return 'Yesterday ' + timeStr;
        }
        if (d.getTime() >= todayStart) {
          return 'Today ' + timeStr;
        }
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return y + '/' + m + '/' + day + ' ' + timeStr;
      }

      function shortenRefLabel(name) {
        if (!name || name.length <= 22) return name;
        const parts = name.split('/');
        if (parts.length >= 3) {
          return '../' + parts.slice(-2).join('/');
        }
        return name;
      }

      function renderCommits() {
        if (!state.commits.length) {
          el.logList.innerHTML = '<div class="empty-state">No commits match the current filter.</div>';
          el.logFooter.style.display = 'none';
          return;
        }

        const rowsHtml = state.commits.map((commit, idx) => {
          const node = state.layout[idx] || { lane: 0, color: 0, incoming: [], outgoing: [], width: 1 };
          const rowLanes = computeRowLanes(node);
          const rowGraphWidth = rowLanes * LANE_WIDTH + 10;
          const isSelected = state.selectedOids.includes(commit.oid);
          const isMerge = commit.parents.length > 1;
          const isHead = commit.refs.some((ref) => ref.isHead);

          const badgesHtml = commit.refs.slice(0, 3).map((ref) => {
            const cls = ref.isHead ? 'badge-head' : 'badge-' + ref.kind;
            const icon = ref.kind === 'tag' ? SVG_TAG : SVG_BRANCH;
            const label = shortenRefLabel(ref.name);
            return '<span class="badge ' + cls + '" title="' + escapeHtml(ref.name) + '">' +
              '<span class="badge-icon">' + icon + '</span>' +
              '<span style="overflow:hidden;text-overflow:ellipsis;">' + escapeHtml(label) + '</span></span>';
          }).join('');

          const relDate = formatRelativeDate(commit.timestamp, commit.date);

          return '<div class="commit-row' + (isSelected ? ' selected' : '') + (isMerge ? ' is-merge' : '') + '" data-index="' + idx + '" data-oid="' + escapeHtml(commit.oid) + '" role="option" aria-selected="' + isSelected + '">' +
            '<div class="col-graph" style="width:' + rowGraphWidth + 'px">' + renderRowSvg(node, rowLanes, isMerge, isSelected, isHead) + '</div>' +
            '<div class="col-subject"><span class="commit-subject-text" title="' + escapeHtml(commit.subject) + '">' + escapeHtml(commit.subject) + '</span></div>' +
            (badgesHtml ? '<div class="col-refs">' + badgesHtml + '</div>' : '') +
            '<div class="col-author" title="' + escapeHtml(commit.author) + '">' + escapeHtml(commit.author) + '</div>' +
            '<div class="col-date" title="' + escapeHtml(commit.date) + '">' + escapeHtml(relDate) + '</div>' +
            '</div>';
        }).join('');

        el.logList.innerHTML = rowsHtml;

        if (state.limited) {
          el.logFooter.style.display = 'block';
          el.logFooter.textContent = 'Showing first ' + state.commits.length.toLocaleString() + ' commits. Use branch, user, or date filters to narrow history.';
        } else {
          el.logFooter.style.display = 'block';
          el.logFooter.textContent = state.commits.length.toLocaleString() + ' commit' + (state.commits.length === 1 ? '' : 's');
        }
      }

      function updateSelectionBadge() {
        const count = state.selectedOids.length;
        if (count > 1) {
          el.selectionBadge.textContent = count + ' selected';
          el.selectionBadge.style.display = 'inline-block';
        } else {
          el.selectionBadge.style.display = 'none';
        }
      }

      function applySelection(selectedOids, primaryIndex, parentOid) {
        state.selectedOids = selectedOids;
        state.selectedCommitIndex = primaryIndex;
        state.activeParentOid = parentOid;
        state.localCompareOid = null;
        const primaryCommit = primaryIndex >= 0 && primaryIndex < state.commits.length
          ? state.commits[primaryIndex]
          : null;
        state.selectedOid = primaryCommit ? primaryCommit.oid : null;

        const selectedSet = new Set(selectedOids);
        const rows = el.logList.querySelectorAll('.commit-row');
        rows.forEach((row) => {
          const oid = row.getAttribute('data-oid');
          const isSel = oid ? selectedSet.has(oid) : false;
          row.classList.toggle('selected', isSel);
          row.setAttribute('aria-selected', isSel ? 'true' : 'false');
        });

        updateSelectionBadge();

        const selectedRow = el.logList.querySelector('.commit-row[data-index="' + primaryIndex + '"]');
        if (selectedRow && typeof selectedRow.scrollIntoView === 'function') {
          selectedRow.scrollIntoView({ block: 'nearest' });
        }

        if (state.activeRepoId && primaryCommit) {
          if (selectedOids.length >= 2) {
            const oldestFirst = state.commits
              .filter((c) => selectedSet.has(c.oid))
              .reverse()
              .map((c) => ({
                oid: c.oid,
                parents: c.parents,
                shortOid: c.shortOid,
                subject: c.subject
              }));
            vscode.postMessage({
              type: 'selectCommits',
              repoId: state.activeRepoId,
              commits: oldestFirst
            });
          } else {
            vscode.postMessage({
              type: 'selectCommit',
              repoId: state.activeRepoId,
              oid: primaryCommit.oid,
              parents: primaryCommit.parents,
              parentOid: parentOid
            });
          }
        }
      }

      function selectCommitByIndex(index, parentOid) {
        if (index < 0 || index >= state.commits.length) return;
        const commit = state.commits[index];
        state.lastAnchorIndex = index;
        applySelection([commit.oid], index, parentOid);
      }

      function handleCommitRowClick(index, event) {
        if (index < 0 || index >= state.commits.length) return;
        const commit = state.commits[index];
        const isToggle = !!(event && (event.ctrlKey || event.metaKey));
        const isRange = !!(event && event.shiftKey);

        if (isRange && state.lastAnchorIndex >= 0 && state.lastAnchorIndex < state.commits.length) {
          const start = Math.min(state.lastAnchorIndex, index);
          const end = Math.max(state.lastAnchorIndex, index);
          const rangeOids = [];
          for (let i = start; i <= end; i += 1) {
            rangeOids.push(state.commits[i].oid);
          }
          applySelection(rangeOids, index, undefined);
        } else if (isToggle) {
          const nextSet = new Set(state.selectedOids);
          if (nextSet.has(commit.oid) && nextSet.size > 1) {
            nextSet.delete(commit.oid);
          } else {
            nextSet.add(commit.oid);
          }
          state.lastAnchorIndex = index;
          const ordered = state.commits.filter((c) => nextSet.has(c.oid)).map((c) => c.oid);
          const nextPrimaryOid = nextSet.has(commit.oid) ? commit.oid : ordered[0];
          const nextPrimaryIdx = state.commits.findIndex((c) => c.oid === nextPrimaryOid);
          applySelection(ordered, nextPrimaryIdx >= 0 ? nextPrimaryIdx : index, undefined);
        } else {
          selectCommitByIndex(index);
        }
      }

      function requestLocalCompare(oid) {
        state.localCompareOid = oid;
        vscode.postMessage({ type: 'compareWithLocal', repoId: state.activeRepoId, oid: oid });
      }

      function renderDetails() {
        const md = state.multiDetails;
        if (md) {
          el.parentCompareWrap.style.display = 'none';
          const newestFirst = md.commits.slice().reverse();
          const listHtml = newestFirst
            .map((c) => '<li class="multi-commit-item"><code>' + escapeHtml(c.shortOid) + '</code><span title="' + escapeHtml(c.subject) + '">' + escapeHtml(c.subject) + '</span></li>')
            .join('');
          el.detailsHeader.innerHTML =
            '<div class="details-subject">' + md.commits.length + ' commits selected</div>' +
            '<div class="details-oneline">Comparing <code>' + escapeHtml(md.baseOid.slice(0, 7)) + '</code> &harr; <code>' + escapeHtml(md.targetOid.slice(0, 7)) + '</code></div>' +
            '<ul class="multi-commit-list">' + listHtml + '</ul>';
          renderChangedFiles();
          return;
        }

        const d = state.details;
        if (!d) {
          el.detailsHeader.innerHTML = '<div class="empty-state">Select a commit to inspect details and changed files.</div>';
          el.filesCountLabel.textContent = '0 files';
          el.filesList.innerHTML = '';
          el.parentCompareWrap.style.display = 'none';
          el.rightDiffBtn.disabled = true;
          el.rightJumpBtn.disabled = true;
          return;
        }

        if (d.parents.length > 1) {
          const options = d.parents.map((p, i) => {
            const sel = (state.activeParentOid ? state.activeParentOid === p : i === 0) ? ' selected' : '';
            return '<option value="' + escapeHtml(p) + '"' + sel + '>Parent ' + (i + 1) + ' (' + escapeHtml(p.slice(0, 7)) + ')</option>';
          }).join('');
          el.parentSelect.innerHTML = options;
          el.parentCompareWrap.style.display = 'inline-flex';
        } else {
          el.parentCompareWrap.style.display = 'none';
        }

        const commitObj = state.commits.find((c) => c.oid === d.oid);
        const relDate = commitObj ? formatRelativeDate(commitObj.timestamp, d.date) : d.date;
        const emailHtml = d.authorEmail
          ? ' <span class="details-email">&lt;' + escapeHtml(d.authorEmail) + '&gt;</span>'
          : '';
        const refsList = commitObj && commitObj.refs && commitObj.refs.length
          ? commitObj.refs.map((r) => (r.isHead && r.kind === 'local' ? 'HEAD (' + r.name + ')' : r.name))
          : [];
        const refsLineHtml = refsList.length
          ? '<div class="details-refs-line">In ' + refsList.length + ' branch' + (refsList.length === 1 ? '' : 'es') + ': ' + escapeHtml(refsList.join(', ')) + '</div>'
          : '';

        el.detailsHeader.innerHTML =
          '<div class="details-subject">' + escapeHtml(d.subject) + '</div>' +
          (d.body ? '<div class="details-body">' + escapeHtml(d.body) + '</div>' : '') +
          '<div class="details-oneline">' +
            '<button id="copyDetailsHashBtn" class="details-hash-btn" type="button" title="Click to copy full hash: ' + escapeHtml(d.oid) + '">' + escapeHtml(d.shortOid) + '</button> ' +
            escapeHtml(d.author) + emailHtml + ' on ' + escapeHtml(relDate || d.date) +
          '</div>' +
          refsLineHtml;

        const copyDetailsHashBtn = document.getElementById('copyDetailsHashBtn');
        if (copyDetailsHashBtn) {
          copyDetailsHashBtn.addEventListener('click', () => {
            vscode.postMessage({ type: 'copyToClipboard', text: d.oid });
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
          const selCls = entry.index === state.selectedFileIndex ? ' selected' : '';
          html += '<div class="file-row' + selCls + '" data-file-index="' + entry.index + '" style="padding-left:' + pad + 'px" title="' + escapeHtml(entry.change.displayPath) + ' (Click: Diff, Double-click or F4: Jump to Source)">' +
            '<span class="file-status status-' + escapeHtml(entry.change.status) + '">' + escapeHtml(entry.change.status) + '</span>' +
            '<span class="file-name">' + escapeHtml(label) + '</span>' +
            (entry.change.identical ? '<span class="file-identical-tag">(identical)</span>' : '') +
            '</div>';
        }
        return html;
      }

      function renderChangedFiles() {
        const count = state.changes.length;
        const countLabel = count + ' file' + (count === 1 ? '' : 's');
        el.filesCountLabel.textContent = countLabel;
        el.rightDiffBtn.disabled = state.selectedFileIndex < 0 || !count;
        el.rightJumpBtn.disabled = state.selectedFileIndex < 0 || !count;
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
            const selCls = idx === state.selectedFileIndex ? ' selected' : '';
            return '<div class="file-row' + selCls + '" data-file-index="' + idx + '" title="' + escapeHtml(c.displayPath) + ' (Click: Diff, Double-click or F4: Jump to Source)">' +
              '<span class="file-status status-' + escapeHtml(c.status) + '">' + escapeHtml(c.status) + '</span>' +
              '<span class="file-name">' + escapeHtml(label) + '</span>' +
              (c.identical ? '<span class="file-identical-tag">(identical)</span>' : '') +
              (dir ? '<span class="file-dir">' + escapeHtml(dir) + '</span>' : '') +
              '</div>';
          }).join('');
        } else {
          const tree = buildFileTree(state.changes);
          const rootCollapsed = !!state.collapsedDirs['__root__'];
          const rootHeader = '<div class="folder-row" data-dir="__root__" style="padding-left:8px;font-weight:500;">' +
            '<span class="folder-caret">' + (rootCollapsed ? '&#9656;' : '&#9662;') + '</span>' +
            '<span style="display:inline-flex;align-items:center;color:var(--fg-muted);">' + SVG_FOLDER + '</span>' +
            '<span>' + escapeHtml(countLabel) + '</span></div>';
          el.filesList.innerHTML = rootHeader + (rootCollapsed ? '' : renderTreeNodes(tree, 1));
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

      el.regexToggleBtn.addEventListener('click', () => {
        state.filter.regex = !state.filter.regex;
        el.regexToggleBtn.classList.toggle('active', state.filter.regex);
        postLoadLog();
      });

      el.caseToggleBtn.addEventListener('click', () => {
        state.filter.matchCase = !state.filter.matchCase;
        el.caseToggleBtn.classList.toggle('active', state.filter.matchCase);
        postLoadLog();
      });

      el.dateFilterBtn.addEventListener('click', (event) => {
        if (event.target.closest('#dateFilterClear')) {
          event.stopPropagation();
          state.filter.since = '';
          state.filter.sinceLabel = 'All';
          el.dateDropdownList.querySelectorAll('.dropdown-item').forEach((it) => {
            it.classList.toggle('selected', it.getAttribute('data-date-value') === '');
          });
          updateFilterPills();
          closeDropdowns();
          postLoadLog();
          return;
        }
        event.stopPropagation();
        toggleDropdown('date');
      });

      el.dateDropdownList.addEventListener('click', (event) => {
        const item = event.target.closest('.dropdown-item');
        if (!item) return;
        const val = item.getAttribute('data-date-value') || '';
        const lbl = item.getAttribute('data-date-label') || 'All';
        state.filter.since = val;
        state.filter.sinceLabel = lbl;
        el.dateDropdownList.querySelectorAll('.dropdown-item').forEach((it) => {
          it.classList.toggle('selected', it === item);
        });
        updateFilterPills();
        closeDropdowns();
        postLoadLog();
      });

      el.parentSelect.addEventListener('change', () => {
        if (!state.activeRepoId || !state.details) return;
        state.activeParentOid = el.parentSelect.value;
        vscode.postMessage({
          type: 'selectCommit',
          repoId: state.activeRepoId,
          oid: state.details.oid,
          parents: state.details.parents,
          parentOid: el.parentSelect.value
        });
      });

      el.rightDiffBtn.addEventListener('click', () => {
        if (state.selectedFileIndex >= 0) {
          openFileDiffByIndex(state.selectedFileIndex);
        }
      });

      el.rightJumpBtn.addEventListener('click', () => {
        if (state.selectedFileIndex >= 0) {
          openSourceFileByIndex(state.selectedFileIndex);
        }
      });

      el.branchFilterBtn.addEventListener('click', (event) => {
        if (event.target.closest('#branchFilterClear')) {
          event.stopPropagation();
          state.filter.refs = [];
          updateFilterPills();
          renderRefsTree();
          renderBranchDropdown();
          closeDropdowns();
          postLoadLog();
          return;
        }
        event.stopPropagation();
        toggleDropdown('branch');
      });

      el.authorFilterBtn.addEventListener('click', (event) => {
        if (event.target.closest('#authorFilterClear')) {
          event.stopPropagation();
          state.filter.author = '';
          state.authorDropdownQuery = '';
          updateFilterPills();
          renderAuthorDropdown();
          closeDropdowns();
          postLoadLog();
          return;
        }
        event.stopPropagation();
        toggleDropdown('author');
      });

      el.branchDropdownSearch.addEventListener('input', () => {
        state.branchDropdownSearch = el.branchDropdownSearch.value;
        renderBranchDropdown();
      });

      el.branchDropdownList.addEventListener('click', (event) => {
        const item = event.target.closest('.dropdown-item');
        if (!item) return;
        const action = item.getAttribute('data-branch-action');
        if (action === 'all') {
          state.filter.refs = [];
          closeDropdowns();
        } else {
          const ref = item.getAttribute('data-branch-ref');
          if (ref) {
            const idx = state.filter.refs.indexOf(ref);
            if (idx >= 0) {
              state.filter.refs.splice(idx, 1);
            } else {
              state.filter.refs.push(ref);
            }
          }
        }
        updateFilterPills();
        renderRefsTree();
        renderBranchDropdown();
        postLoadLog();
      });

      el.authorDropdownInput.addEventListener('input', () => {
        state.authorDropdownQuery = el.authorDropdownInput.value;
        renderAuthorDropdown();
      });

      el.authorDropdownInput.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
          event.preventDefault();
          state.filter.author = el.authorDropdownInput.value.trim();
          updateFilterPills();
          closeDropdowns();
          postLoadLog();
        } else if (event.key === 'Escape') {
          closeDropdowns();
        }
      });

      el.authorDropdownList.addEventListener('click', (event) => {
        const item = event.target.closest('.dropdown-item');
        if (!item) return;
        const action = item.getAttribute('data-author-action');
        if (action === 'all') {
          state.filter.author = '';
          state.authorDropdownQuery = '';
        } else {
          const val = item.getAttribute('data-author-value') || '';
          state.filter.author = val;
        }
        updateFilterPills();
        renderAuthorDropdown();
        closeDropdowns();
        postLoadLog();
      });

      document.addEventListener('click', (event) => {
        if (!event.target.closest('.filter-dropdown-wrap')) {
          closeDropdowns();
        }
      });

      document.addEventListener('keydown', (event) => {
        if (document.body.dataset.tab !== 'log') return;
        if (event.key === 'Escape') {
          closeDropdowns();
        }
      });

      // Right-clicks do not fire 'click', so dismiss menus for them separately.
      document.addEventListener('contextmenu', (event) => {
        if (!event.target.closest('.filter-dropdown-wrap')) {
          closeDropdowns();
        }
        if (!event.target.closest('.commit-row, .file-row, .ref-row[data-ref]')) {
          hideContextMenu();
        }
      });

      // Clicks outside the webview iframe never reach the document.
      window.addEventListener('blur', () => {
        closeDropdowns();
        hideContextMenu();
      });

      el.refreshBtn.addEventListener('click', () => {
        vscode.postMessage({
          type: 'refresh',
          repoId: state.activeRepoId || undefined,
          filter: {
            search: state.filter.search,
            refs: state.filter.refs.slice(),
            author: state.filter.author
          }
        });
      });

      el.dismissErrorBtn.addEventListener('click', hideError);

      el.refsSearchInput.addEventListener('input', () => {
        state.refsSearch = el.refsSearchInput.value;
        renderRefsTree();
      });

      el.refsTree.addEventListener('click', (event) => {
        const groupHeader = event.target.closest('[data-group]');
        if (groupHeader) {
          const group = groupHeader.getAttribute('data-group');
          if (group) {
            state.collapsedGroups[group] = !state.collapsedGroups[group];
            renderRefsTree();
          }
          return;
        }
        const folderRow = event.target.closest('[data-ref-folder]');
        if (folderRow) {
          const folderKey = folderRow.getAttribute('data-ref-folder');
          if (folderKey) {
            state.collapsedRefFolders[folderKey] = !state.collapsedRefFolders[folderKey];
            renderRefsTree();
          }
          return;
        }
        const refItem = event.target.closest('[data-ref]');
        if (refItem) {
          const ref = refItem.getAttribute('data-ref') || '';
          state.filter.refs = ref ? [ref] : [];
          updateFilterPills();
          renderRefsTree();
          renderBranchDropdown();
          postLoadLog();
        }
      });

      function hideContextMenu() {
        el.commitContextMenu.classList.remove('visible');
        if (el.fileContextMenu) {
          el.fileContextMenu.classList.remove('visible');
        }
        el.refContextMenu.classList.remove('visible');
      }

      // Right-click on a branch or tag in the left tree.
      el.refsTree.addEventListener('contextmenu', (event) => {
        const row = event.target.closest('.ref-row[data-ref]');
        const fullName = row ? row.getAttribute('data-ref') : '';
        const ref = fullName && state.refsSnapshot
          ? state.refsSnapshot.refs.find((r) => r.fullName === fullName)
          : null;
        if (!ref) return;
        event.preventDefault();
        hideContextMenu();
        state.refMenuTarget = ref;
        el.ctxRefCheckoutBtn.disabled = ref.isCurrent;
        el.ctxRefRenameBtn.disabled = ref.kind !== 'local';
        el.refContextMenu.classList.add('visible');
        const menuRect = el.refContextMenu.getBoundingClientRect();
        el.refContextMenu.style.left = Math.min(event.clientX, Math.max(4, window.innerWidth - menuRect.width - 4)) + 'px';
        el.refContextMenu.style.top = Math.min(event.clientY, Math.max(4, window.innerHeight - menuRect.height - 4)) + 'px';
      });

      el.ctxRefCheckoutBtn.addEventListener('click', () => {
        const ref = state.refMenuTarget;
        hideContextMenu();
        if (ref && state.activeRepoId) {
          vscode.postMessage({ type: 'checkoutRef', repoId: state.activeRepoId, fullName: ref.fullName });
        }
      });

      el.ctxRefRenameBtn.addEventListener('click', () => {
        const ref = state.refMenuTarget;
        hideContextMenu();
        if (ref && state.activeRepoId) {
          vscode.postMessage({ type: 'renameBranch', repoId: state.activeRepoId, fullName: ref.fullName });
        }
      });

      function showContextMenu(x, y) {
        const count = state.selectedOids.length;
        el.ctxResetBtn.disabled = count !== 1;
        el.ctxTagBtn.disabled = count !== 1;
        el.ctxCompareLocalBtn.disabled = count !== 1;
        el.ctxSquashBtn.disabled = count < 2;
        el.ctxSquashBtn.textContent = count >= 2 ? 'Squash ' + count + ' Commits...' : 'Squash Commits...';
        el.ctxRevertBtn.disabled = count < 1;
        el.ctxRevertBtn.textContent = count >= 2 ? 'Revert ' + count + ' Commits...' : 'Revert Commit...';
        el.ctxDropBtn.disabled = count < 1;
        el.ctxDropBtn.textContent = count >= 2 ? 'Drop ' + count + ' Commits...' : 'Drop Commit...';
        el.ctxCopyHashBtn.disabled = count < 1;
        el.ctxCopyHashBtn.textContent = count >= 2 ? 'Copy ' + count + ' Revision Numbers' : 'Copy Revision Number';

        el.commitContextMenu.classList.add('visible');
        const menuRect = el.commitContextMenu.getBoundingClientRect();
        const left = Math.min(x, Math.max(4, window.innerWidth - menuRect.width - 4));
        const top = Math.min(y, Math.max(4, window.innerHeight - menuRect.height - 4));
        el.commitContextMenu.style.left = left + 'px';
        el.commitContextMenu.style.top = top + 'px';
      }

      function closeTagModal() {
        el.tagModal.classList.remove('visible');
        state.tagTargetOid = null;
      }

      function openTagModal(oid) {
        state.tagTargetOid = oid;
        el.tagSummary.innerHTML = 'New tag on <code>' + escapeHtml(oid.slice(0, 7)) + '</code>';
        el.tagNameInput.value = '';
        el.tagError.classList.remove('visible');
        el.tagConfirmBtn.disabled = true;
        el.tagModal.classList.add('visible');
        el.tagNameInput.focus();
      }

      function submitTag() {
        const name = el.tagNameInput.value.trim();
        if (!state.activeRepoId || !state.tagTargetOid || !name || el.tagConfirmBtn.disabled) return;
        el.tagConfirmBtn.disabled = true;
        vscode.postMessage({
          type: 'createTag',
          repoId: state.activeRepoId,
          targetOid: state.tagTargetOid,
          name: name
        });
      }

      function closeResetModal() {
        el.resetModal.classList.remove('visible');
        state.resetInspection = null;
      }

      function updateResetHardWarning() {
        const checked = document.querySelector('input[name="resetMode"]:checked');
        const mode = checked ? checked.value : 'mixed';
        const dirty = !!(state.resetInspection && state.resetInspection.hasLocalChanges);
        el.resetHardWarning.classList.toggle('visible', mode === 'hard' && dirty);
      }

      function openResetModal(inspection) {
        state.resetInspection = inspection;
        el.resetSummary.innerHTML =
          'Reset <code>' + escapeHtml(inspection.branchName) + '</code> to <code>' +
          escapeHtml(inspection.shortOid) + '</code> — ' + escapeHtml(inspection.subject);
        const mixedRadio = document.querySelector('input[name="resetMode"][value="mixed"]');
        if (mixedRadio) mixedRadio.checked = true;
        el.resetConfirmBtn.disabled = false;
        updateResetHardWarning();
        el.resetModal.classList.add('visible');
      }

      function closeSquashModal() {
        el.squashModal.classList.remove('visible');
        state.squashInspection = null;
      }

      function openSquashModal(inspection) {
        state.squashInspection = inspection;
        if (!inspection.valid) {
          el.squashSummary.textContent = 'Squash Commits';
          el.squashPushedWarning.classList.remove('visible');
          el.squashError.textContent = inspection.error || 'Selected commits cannot be squashed.';
          el.squashError.classList.add('visible');
          el.squashMessageInput.value = '';
          el.squashMessageInput.disabled = true;
          el.squashAutostashCheck.checked = false;
          el.squashAutostashCheck.disabled = true;
          el.squashConfirmBtn.disabled = true;
        } else {
          el.squashSummary.innerHTML = 'Squashing <strong>' + inspection.commits.length + '</strong> commits into one commit.';
          el.squashPushedWarning.classList.toggle('visible', !!inspection.hasPushedCommits);
          el.squashError.classList.remove('visible');
          el.squashError.textContent = '';
          el.squashMessageInput.disabled = false;
          el.squashMessageInput.value = inspection.combinedMessage || '';
          el.squashAutostashCheck.disabled = false;
          el.squashAutostashCheck.checked = !!inspection.hasLocalChanges;
          el.squashConfirmBtn.disabled = false;
        }
        el.squashModal.classList.add('visible');
        if (inspection.valid) {
          el.squashMessageInput.focus();
        }
      }

      function closeRevertModal() {
        el.revertModal.classList.remove('visible');
        state.revertInspection = null;
      }

      function openRevertModal(inspection) {
        state.revertInspection = inspection;
        el.revertNoCommitCheck.checked = false;

        if (!inspection.valid) {
          el.revertSummary.textContent = 'Revert Commit';
          el.revertMainlineField.style.display = 'none';
          el.revertDirtyWarning.classList.remove('visible');
          el.revertError.textContent = inspection.error || 'Selected commit(s) cannot be reverted.';
          el.revertError.classList.add('visible');
          el.revertConfirmBtn.disabled = true;
        } else {
          if (inspection.commits.length === 1) {
            const c = inspection.commits[0];
            el.revertSummary.innerHTML =
              'Revert commit <code>' + escapeHtml(c.shortOid) + '</code> — ' + escapeHtml(c.subject);
          } else {
            const items = inspection.commits
              .map((c) => '<li><code>' + escapeHtml(c.shortOid) + '</code> ' + escapeHtml(c.subject) + '</li>')
              .join('');
            el.revertSummary.innerHTML =
              '<div>Revert <strong>' + inspection.commits.length + '</strong> commits (newest first):</div>' +
              '<ul class="revert-commit-list">' + items + '</ul>';
          }

          if (inspection.isMerge && inspection.parents && inspection.parents.length > 1) {
            el.revertMainlineSelect.innerHTML = inspection.parents
              .map((p) =>
                '<option value="' + p.index + '">Parent ' + p.index + ': ' +
                escapeHtml(p.shortOid) + ' — ' + escapeHtml(p.subject) + '</option>'
              )
              .join('');
            el.revertMainlineSelect.value = '1';
            el.revertMainlineField.style.display = 'flex';
          } else {
            el.revertMainlineField.style.display = 'none';
          }

          el.revertDirtyWarning.classList.toggle('visible', !!inspection.hasLocalChanges);
          el.revertError.classList.remove('visible');
          el.revertError.textContent = '';
          el.revertConfirmBtn.disabled = false;
        }

        el.revertModal.classList.add('visible');
      }

      function closeDropModal() {
        el.dropModal.classList.remove('visible');
        state.dropInspection = null;
      }

      function openDropModal(inspection) {
        state.dropInspection = inspection;
        const count = inspection.commits ? inspection.commits.length : 0;
        el.dropModalTitle.textContent = count >= 2 ? 'Drop ' + count + ' Commits' : 'Drop Commit';

        if (!inspection.valid) {
          el.dropSummary.textContent = 'Drop Commit';
          el.dropPushedWarning.classList.remove('visible');
          el.dropError.textContent = inspection.error || 'Selected commit(s) cannot be dropped.';
          el.dropError.classList.add('visible');
          el.dropAutostashCheck.checked = false;
          el.dropAutostashCheck.disabled = true;
          el.dropConfirmBtn.disabled = true;
        } else {
          if (count === 1) {
            const c = inspection.commits[0];
            el.dropSummary.innerHTML =
              'Permanently drop commit <code>' + escapeHtml(c.shortOid) + '</code> — ' + escapeHtml(c.subject);
          } else {
            const items = inspection.commits
              .map((c) => '<li><code>' + escapeHtml(c.shortOid) + '</code> ' + escapeHtml(c.subject) + '</li>')
              .join('');
            el.dropSummary.innerHTML =
              '<div>Permanently drop <strong>' + count + '</strong> commits:</div>' +
              '<ul class="revert-commit-list">' + items + '</ul>';
          }
          el.dropPushedWarning.classList.toggle('visible', !!inspection.hasPushedCommits);
          el.dropError.classList.remove('visible');
          el.dropError.textContent = '';
          el.dropAutostashCheck.disabled = false;
          el.dropAutostashCheck.checked = !!inspection.hasLocalChanges;
          el.dropConfirmBtn.disabled = false;
        }

        el.dropModal.classList.add('visible');
      }

      el.logList.addEventListener('click', (event) => {
        hideContextMenu();
        const row = event.target.closest('.commit-row');
        if (!row) return;
        const idx = Number.parseInt(row.getAttribute('data-index') || '-1', 10);
        if (idx >= 0) {
          el.logList.focus();
          handleCommitRowClick(idx, event);
        }
      });

      el.logList.addEventListener('contextmenu', (event) => {
        const row = event.target.closest('.commit-row');
        if (!row) return;
        event.preventDefault();
        const idx = Number.parseInt(row.getAttribute('data-index') || '-1', 10);
        const oid = row.getAttribute('data-oid');
        if (idx < 0 || !oid) return;
        el.logList.focus();
        if (!state.selectedOids.includes(oid)) {
          selectCommitByIndex(idx);
        }
        showContextMenu(event.clientX, event.clientY);
      });

      document.addEventListener('click', (event) => {
        if (!el.commitContextMenu.contains(event.target) && !el.fileContextMenu.contains(event.target) && !el.refContextMenu.contains(event.target)) {
          hideContextMenu();
        }
      });

      document.addEventListener('keydown', (event) => {
        if (document.body.dataset.tab !== 'log') return;
        if (event.key === 'Escape') {
          hideContextMenu();
          closeTagModal();
          closeResetModal();
          closeSquashModal();
          closeRevertModal();
          closeDropModal();
          return;
        }
        if (event.key === 'F4' && !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey) {
          const tag = event.target && event.target.tagName ? event.target.tagName.toLowerCase() : '';
          const modalOpen =
            el.tagModal.classList.contains('visible') ||
            el.resetModal.classList.contains('visible') ||
            el.squashModal.classList.contains('visible') ||
            el.revertModal.classList.contains('visible') ||
            el.dropModal.classList.contains('visible');
          if (!modalOpen && tag !== 'input' && tag !== 'textarea' && tag !== 'select' && state.selectedFileIndex >= 0) {
            event.preventDefault();
            openSourceFileByIndex(state.selectedFileIndex);
          }
        }
      });

      el.ctxResetBtn.addEventListener('click', () => {
        hideContextMenu();
        if (state.activeRepoId && state.selectedOids.length === 1) {
          vscode.postMessage({
            type: 'inspectReset',
            repoId: state.activeRepoId,
            targetOid: state.selectedOids[0]
          });
        }
      });

      el.ctxTagBtn.addEventListener('click', () => {
        hideContextMenu();
        if (state.activeRepoId && state.selectedOids.length === 1) {
          openTagModal(state.selectedOids[0]);
        }
      });

      el.tagCancelBtn.addEventListener('click', closeTagModal);
      el.tagConfirmBtn.addEventListener('click', submitTag);
      el.tagNameInput.addEventListener('input', () => {
        el.tagError.classList.remove('visible');
        el.tagConfirmBtn.disabled = !el.tagNameInput.value.trim();
      });
      el.tagNameInput.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' && !event.isComposing) {
          event.preventDefault();
          submitTag();
        }
      });

      el.ctxCompareLocalBtn.addEventListener('click', () => {
        hideContextMenu();
        if (state.activeRepoId && state.selectedOids.length === 1) {
          requestLocalCompare(state.selectedOids[0]);
        }
      });

      el.ctxSquashBtn.addEventListener('click', () => {
        hideContextMenu();
        if (state.activeRepoId && state.selectedOids.length >= 2) {
          vscode.postMessage({
            type: 'inspectSquash',
            repoId: state.activeRepoId,
            selectedOids: state.selectedOids.slice()
          });
        }
      });

      el.ctxRevertBtn.addEventListener('click', () => {
        hideContextMenu();
        if (state.activeRepoId && state.selectedOids.length >= 1) {
          vscode.postMessage({
            type: 'inspectRevert',
            repoId: state.activeRepoId,
            selectedOids: state.selectedOids.slice()
          });
        }
      });

      el.ctxDropBtn.addEventListener('click', () => {
        hideContextMenu();
        if (state.activeRepoId && state.selectedOids.length >= 1) {
          vscode.postMessage({
            type: 'inspectDrop',
            repoId: state.activeRepoId,
            selectedOids: state.selectedOids.slice()
          });
        }
      });

      el.ctxCopyHashBtn.addEventListener('click', () => {
        hideContextMenu();
        // Copy every selected commit, one per line, in the order shown in the list.
        const position = new Map(state.commits.map((c, i) => [c.oid, i]));
        const oids = (state.selectedOids.length ? state.selectedOids : [state.selectedOid])
          .filter(Boolean)
          .sort((x, y) => (position.get(x) ?? 0) - (position.get(y) ?? 0));
        if (oids.length) {
          vscode.postMessage({ type: 'copyToClipboard', text: oids.join('\\n') });
        }
      });

      document.querySelectorAll('input[name="resetMode"]').forEach((radio) => {
        radio.addEventListener('change', updateResetHardWarning);
      });

      el.resetCancelBtn.addEventListener('click', closeResetModal);
      el.resetConfirmBtn.addEventListener('click', () => {
        if (!state.activeRepoId || !state.resetInspection) return;
        const checked = document.querySelector('input[name="resetMode"]:checked');
        const mode = checked ? checked.value : 'mixed';
        el.resetConfirmBtn.disabled = true;
        vscode.postMessage({
          type: 'executeReset',
          repoId: state.activeRepoId,
          targetOid: state.resetInspection.targetOid,
          mode: mode
        });
      });

      el.squashCancelBtn.addEventListener('click', closeSquashModal);
      el.squashConfirmBtn.addEventListener('click', () => {
        if (!state.activeRepoId || !state.squashInspection || !state.squashInspection.valid) return;
        const message = el.squashMessageInput.value.trim();
        if (!message) {
          el.squashError.textContent = 'Commit message cannot be empty.';
          el.squashError.classList.add('visible');
          return;
        }
        el.squashConfirmBtn.disabled = true;
        vscode.postMessage({
          type: 'executeSquash',
          repoId: state.activeRepoId,
          selectedOids: state.squashInspection.commits.map((c) => c.oid),
          message: message,
          autostash: !!el.squashAutostashCheck.checked
        });
      });

      el.continueRebaseBtn.addEventListener('click', () => {
        if (!state.activeRepoId) return;
        vscode.postMessage({ type: 'continueRebase', repoId: state.activeRepoId });
      });

      el.abortRebaseBtn.addEventListener('click', () => {
        if (!state.activeRepoId) return;
        vscode.postMessage({ type: 'abortRebase', repoId: state.activeRepoId });
      });

      el.revertCancelBtn.addEventListener('click', closeRevertModal);
      el.revertConfirmBtn.addEventListener('click', () => {
        if (!state.activeRepoId || !state.revertInspection || !state.revertInspection.valid) return;
        el.revertConfirmBtn.disabled = true;
        const mainline = state.revertInspection.isMerge
          ? Number.parseInt(el.revertMainlineSelect.value || '1', 10)
          : undefined;
        vscode.postMessage({
          type: 'executeRevert',
          repoId: state.activeRepoId,
          selectedOids: state.revertInspection.commits.map((c) => c.oid),
          noCommit: !!el.revertNoCommitCheck.checked,
          mainline
        });
      });

      el.continueRevertBtn.addEventListener('click', () => {
        if (!state.activeRepoId) return;
        vscode.postMessage({ type: 'continueRevert', repoId: state.activeRepoId });
      });

      el.abortRevertBtn.addEventListener('click', () => {
        if (!state.activeRepoId) return;
        vscode.postMessage({ type: 'abortRevert', repoId: state.activeRepoId });
      });

      el.dropCancelBtn.addEventListener('click', closeDropModal);
      el.dropConfirmBtn.addEventListener('click', () => {
        if (!state.activeRepoId || !state.dropInspection || !state.dropInspection.valid) return;
        el.dropConfirmBtn.disabled = true;
        vscode.postMessage({
          type: 'executeDrop',
          repoId: state.activeRepoId,
          selectedOids: state.dropInspection.commits.map((c) => c.oid),
          autostash: !!el.dropAutostashCheck.checked
        });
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

      function selectFileByIndex(index) {
        if (index < 0 || index >= state.changes.length) {
          state.selectedFileIndex = -1;
        } else {
          state.selectedFileIndex = index;
        }
        el.rightDiffBtn.disabled = state.selectedFileIndex < 0;
        el.rightJumpBtn.disabled = state.selectedFileIndex < 0;
        const rows = el.filesList.querySelectorAll('.file-row');
        rows.forEach((row) => {
          const idx = Number.parseInt(row.getAttribute('data-file-index') || '-1', 10);
          row.classList.toggle('selected', idx === state.selectedFileIndex);
        });
        const activeRow = el.filesList.querySelector('.file-row[data-file-index="' + state.selectedFileIndex + '"]');
        if (activeRow && typeof activeRow.scrollIntoView === 'function') {
          activeRow.scrollIntoView({ block: 'nearest' });
        }
      }

      function openFileDiffByIndex(index) {
        const change = state.changes[index];
        if (!change || !state.activeRepoId) return;
        if (state.localCompareOid) {
          vscode.postMessage({
            type: 'openLocalDiff',
            repoId: state.activeRepoId,
            commitOid: state.localCompareOid,
            change
          });
        } else if (state.multiDetails) {
          vscode.postMessage({
            type: 'openDiff',
            repoId: state.activeRepoId,
            commitOid: state.multiDetails.targetOid,
            parentOid: state.multiDetails.baseOid,
            change
          });
        } else if (state.details) {
          vscode.postMessage({
            type: 'openDiff',
            repoId: state.activeRepoId,
            commitOid: state.details.oid,
            parentOid: state.activeParentOid ?? state.details.parents[0],
            change
          });
        }
      }

      function openSourceFileByIndex(index) {
        const change = state.changes[index];
        if (change && state.activeRepoId) {
          vscode.postMessage({
            type: 'openSourceFile',
            repoId: state.activeRepoId,
            change
          });
        }
      }

      function showFileContextMenu(x, y) {
        hideContextMenu();
        el.fileContextMenu.classList.add('visible');
        const menuRect = el.fileContextMenu.getBoundingClientRect();
        const left = Math.min(x, Math.max(4, window.innerWidth - menuRect.width - 4));
        const top = Math.min(y, Math.max(4, window.innerHeight - menuRect.height - 4));
        el.fileContextMenu.style.left = left + 'px';
        el.fileContextMenu.style.top = top + 'px';
      }

      el.ctxFileJumpBtn.addEventListener('click', () => {
        hideContextMenu();
        if (state.selectedFileIndex >= 0) {
          openSourceFileByIndex(state.selectedFileIndex);
        }
      });

      el.ctxFileDiffBtn.addEventListener('click', () => {
        hideContextMenu();
        if (state.selectedFileIndex >= 0) {
          openFileDiffByIndex(state.selectedFileIndex);
        }
      });

      el.filesList.addEventListener('click', (event) => {
        hideContextMenu();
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
        if (fileRow && state.activeRepoId && (state.details || state.multiDetails || state.localCompareOid)) {
          const idx = Number.parseInt(fileRow.getAttribute('data-file-index') || '-1', 10);
          if (idx >= 0) {
            el.filesList.focus();
            selectFileByIndex(idx);
            // The first click of a double-click already opened the diff.
            if (event.detail < 2) openFileDiffByIndex(idx);
          }
        }
      });

      // Double-click jumps to the source file, same as F4.
      el.filesList.addEventListener('dblclick', (event) => {
        const fileRow = event.target.closest('.file-row');
        if (!fileRow) return;
        const idx = Number.parseInt(fileRow.getAttribute('data-file-index') || '-1', 10);
        if (idx >= 0) openSourceFileByIndex(idx);
      });

      el.filesList.addEventListener('contextmenu', (event) => {
        const fileRow = event.target.closest('.file-row');
        if (!fileRow) return;
        event.preventDefault();
        const idx = Number.parseInt(fileRow.getAttribute('data-file-index') || '-1', 10);
        if (idx >= 0) {
          el.filesList.focus();
          selectFileByIndex(idx);
          showFileContextMenu(event.clientX, event.clientY);
        }
      });

      el.filesList.addEventListener('keydown', (event) => {
        if (!state.changes.length) return;
        if (event.key === 'ArrowDown') {
          event.preventDefault();
          const next = Math.min(state.changes.length - 1, Math.max(0, state.selectedFileIndex + 1));
          selectFileByIndex(next);
        } else if (event.key === 'ArrowUp') {
          event.preventDefault();
          const next = Math.max(0, state.selectedFileIndex <= 0 ? 0 : state.selectedFileIndex - 1);
          selectFileByIndex(next);
        } else if (event.key === 'Enter' && state.selectedFileIndex >= 0) {
          event.preventDefault();
          openFileDiffByIndex(state.selectedFileIndex);
        }
      });

      // Resizable splitters
      function attachSplitter(splitter, targetPane, side) {
        splitter.addEventListener('mousedown', (startEvt) => {
          startEvt.preventDefault();
          const startX = startEvt.clientX;
          const startWidth = targetPane.getBoundingClientRect().width;
          // Grow as far as the panel allows while the commit list keeps its 300px minimum.
          const otherPane = side === 'left' ? el.rightPane : el.leftPane;
          const minWidth = side === 'left' ? 150 : 220;
          const minOtherWidth = 220;
          // An undragged right pane is still flexible, so it only needs its minimum.
          const otherWidth = side === 'left' && !otherPane.style.flex
            ? minOtherWidth
            : otherPane.getBoundingClientRect().width;
          const maxWidth = targetPane.parentElement.clientWidth - otherWidth -
            el.splitterLeft.offsetWidth - el.splitterRight.offsetWidth - 300;
          splitter.classList.add('dragging');

          function onMove(moveEvt) {
            const delta = moveEvt.clientX - startX;
            const nextWidth = side === 'left' ? startWidth + delta : startWidth - delta;
            const clamped = Math.max(minWidth, Math.min(maxWidth, nextWidth));
            if (side === 'right') targetPane.style.flex = '0 0 auto';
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

      if (el.splitterDetails) {
        el.splitterDetails.addEventListener('mousedown', (startEvt) => {
          startEvt.preventDefault();
          const startY = startEvt.clientY;
          const startHeight = el.detailsHeader.getBoundingClientRect().height;
          const paneHeight = el.rightPane.getBoundingClientRect().height;
          el.splitterDetails.classList.add('dragging');

          function onMove(moveEvt) {
            const delta = startY - moveEvt.clientY;
            const maxH = Math.max(120, paneHeight - 120);
            const clamped = Math.max(72, Math.min(maxH, startHeight + delta));
            el.detailsHeader.style.maxHeight = 'none';
            el.detailsHeader.style.height = clamped + 'px';
          }

          function onUp() {
            el.splitterDetails.classList.remove('dragging');
            window.removeEventListener('mousemove', onMove);
            window.removeEventListener('mouseup', onUp);
          }

          window.addEventListener('mousemove', onMove);
          window.addEventListener('mouseup', onUp);
        });
      }

      // Message handler from Extension Host
      window.addEventListener('message', (event) => {
        const msg = event.data;
        if (!msg || msg.scope === 'commit' || typeof msg.type !== 'string') return;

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
              renderBranchDropdown();
            }
            break;
          case 'branchRenamed':
            if (msg.repoId === state.activeRepoId) {
              state.filter.refs = (state.filter.refs || []).map((r) => (r === msg.oldFullName ? msg.newFullName : r));
              updateFilterPills();
            }
            break;
          case 'authorsLoaded':
            if (msg.repoId === state.activeRepoId) {
              state.authors = msg.authors || [];
              state.currentUser = msg.currentUser || {};
              updateFilterPills();
              renderAuthorDropdown();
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
                const compareOid = state.localCompareOid;
                selectCommitByIndex(existingIdx >= 0 ? existingIdx : 0);
                // Keep the local comparison open across refreshes.
                if (compareOid && compareOid === state.selectedOid) {
                  requestLocalCompare(compareOid);
                }
                applyReveal();
              } else {
                state.selectedOid = null;
                state.selectedOids = [];
                state.lastAnchorIndex = -1;
                state.selectedCommitIndex = -1;
                state.details = null;
                state.changes = [];
                updateSelectionBadge();
                renderDetails();
              }
            }
            break;
          case 'commitDetailsLoaded':
            if (msg.repoId === state.activeRepoId && msg.details.oid === state.selectedOid && state.selectedOids.length <= 1 && !state.localCompareOid) {
              state.multiDetails = null;
              state.details = msg.details;
              state.changes = msg.changes || [];
              state.selectedFileIndex = -1;
              state.activeParentOid = msg.activeParentOid;
              renderDetails();
            }
            break;
          case 'multiCommitDetailsLoaded':
            if (msg.repoId === state.activeRepoId && state.selectedOids.length >= 2) {
              state.details = null;
              state.multiDetails = {
                commits: msg.commits || [],
                baseOid: msg.baseOid,
                targetOid: msg.targetOid
              };
              state.changes = msg.changes || [];
              state.selectedFileIndex = -1;
              state.activeParentOid = msg.baseOid;
              renderDetails();
            }
            break;
          case 'operationState':
            if (msg.repoId === state.activeRepoId) {
              state.rebaseInProgress = !!(msg.state && msg.state.rebaseInProgress);
              state.revertInProgress = !!(msg.state && msg.state.revertInProgress);
              el.rebaseBanner.classList.toggle('visible', state.rebaseInProgress);
              el.revertBanner.classList.toggle('visible', state.revertInProgress);
            }
            break;
          case 'resetInspected':
            if (msg.repoId === state.activeRepoId && msg.inspection) {
              openResetModal(msg.inspection);
            }
            break;
          case 'resetCompleted':
            if (msg.repoId === state.activeRepoId) {
              closeResetModal();
            }
            break;
          case 'revealCommit':
            state.pendingRevealOid = msg.oid;
            // A repository switch is followed by a fresh log, which applies it.
            if (!msg.reload) applyReveal();
            break;
          case 'stepFile': {
            const order = Array.from(el.filesList.querySelectorAll('.file-row'))
              .map((row) => Number.parseInt(row.getAttribute('data-file-index'), 10));
            // Past either end, wrap around to the other one.
            const next = order[(order.indexOf(state.selectedFileIndex) + msg.direction + order.length) % order.length];
            if (next !== undefined) {
              selectFileByIndex(next);
              openFileDiffByIndex(next);
            }
            break;
          }
          case 'localCompareLoaded':
            if (msg.repoId === state.activeRepoId && msg.oid === state.localCompareOid) {
              state.details = null;
              state.multiDetails = null;
              state.changes = msg.changes || [];
              state.selectedFileIndex = -1;
              el.parentCompareWrap.style.display = 'none';
              el.detailsHeader.innerHTML =
                '<div class="details-subject">Compare with Local</div>' +
                '<div class="details-oneline">Comparing <code>' + escapeHtml(msg.oid.slice(0, 7)) + '</code> &harr; working tree</div>';
              renderChangedFiles();
            }
            break;
          case 'tagResult':
            if (msg.repoId === state.activeRepoId && msg.result) {
              if (msg.result.status === 'ok') {
                closeTagModal();
              } else {
                el.tagError.textContent = msg.result.message || 'Failed to create tag.';
                el.tagError.classList.add('visible');
                el.tagConfirmBtn.disabled = false;
              }
            }
            break;
          case 'squashInspected':
            if (msg.repoId === state.activeRepoId && msg.inspection) {
              openSquashModal(msg.inspection);
            }
            break;
          case 'squashResult':
            if (msg.repoId === state.activeRepoId && msg.result) {
              if (msg.result.status === 'ok') {
                closeSquashModal();
              } else if (msg.result.status === 'conflict') {
                closeSquashModal();
                state.rebaseInProgress = true;
                el.rebaseBanner.classList.add('visible');
                showError(msg.result.message);
              } else {
                el.squashError.textContent = msg.result.message || 'Squash failed.';
                el.squashError.classList.add('visible');
                el.squashConfirmBtn.disabled = false;
              }
            }
            break;
          case 'revertInspected':
            if (msg.repoId === state.activeRepoId && msg.inspection) {
              openRevertModal(msg.inspection);
            }
            break;
          case 'revertResult':
            if (msg.repoId === state.activeRepoId && msg.result) {
              if (msg.result.status === 'ok') {
                closeRevertModal();
              } else if (msg.result.status === 'conflict') {
                closeRevertModal();
                state.revertInProgress = true;
                el.revertBanner.classList.add('visible');
                showError(msg.result.message);
              } else {
                el.revertError.textContent = msg.result.message || 'Revert failed.';
                el.revertError.classList.add('visible');
                el.revertConfirmBtn.disabled = false;
              }
            }
            break;
          case 'dropInspected':
            if (msg.repoId === state.activeRepoId && msg.inspection) {
              openDropModal(msg.inspection);
            }
            break;
          case 'dropResult':
            if (msg.repoId === state.activeRepoId && msg.result) {
              if (msg.result.status === 'ok') {
                closeDropModal();
              } else if (msg.result.status === 'conflict') {
                closeDropModal();
                state.rebaseInProgress = true;
                el.rebaseBanner.classList.add('visible');
                showError(msg.result.message);
              } else {
                el.dropError.textContent = msg.result.message || 'Drop failed.';
                el.dropError.classList.add('visible');
                el.dropConfirmBtn.disabled = false;
              }
            }
            break;
          case 'error':
            showError(msg.message || 'An unexpected error occurred.');
            break;
        }
      });

      vscode.postMessage({ type: 'ready' });
${commitScript}    })();
  </script>
</body>
</html>`;
}
