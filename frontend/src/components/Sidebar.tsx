import { useState } from 'react';
import type { MouseEvent } from 'react';
import {
  DatabaseIcon,
  PlusIcon,
  PencilIcon,
  TrashIcon,
  SunIcon,
  MoonIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from './Icons';
import Pagination from './Pagination';
import type { Connection } from '../types';
import type { Theme } from '../App';

interface Props {
  connections: Connection[];
  activeId: number | null;
  loading: boolean;
  theme: Theme;
  collapsed: boolean;
  width: number;
  onResizeStart: (e: MouseEvent) => void;
  onResizeAdjust: (delta: number) => void;
  onToggleCollapsed: () => void;
  onToggleTheme: () => void;
  onSelect: (id: number) => void;
  onNew: () => void;
  onEdit: (c: Connection) => void;
  onDelete: (c: Connection) => void;
}

const statusLabel: Record<string, string> = { UP: 'Connected', DOWN: 'Disconnected', ISSUE: 'Issue' };
const PAGE_SIZE = 10;

export default function Sidebar({
  connections,
  activeId,
  loading,
  theme,
  collapsed,
  width,
  onResizeStart,
  onResizeAdjust,
  onToggleCollapsed,
  onToggleTheme,
  onSelect,
  onNew,
  onEdit,
  onDelete,
}: Props) {
  const [page, setPage] = useState(0);
  const totalPages = Math.max(1, Math.ceil(connections.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages - 1);
  const pageConnections = connections.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE);

  if (collapsed) {
    return (
      <aside className="sidebar collapsed">
        <button
          className="sidebar-toggle"
          title="Expand sidebar"
          aria-label="Expand sidebar"
          data-tooltip="Expand sidebar"
          onClick={onToggleCollapsed}
        >
          <ChevronRightIcon size={18} />
        </button>
        <div className="brand-mark">
          <DatabaseIcon size={20} />
        </div>
        <button className="icon-btn new-mini" title="New connection" aria-label="New connection" data-tooltip="New connection" onClick={onNew}>
          <PlusIcon size={18} />
        </button>
        <ul className="conn-list conn-list-mini">
          {pageConnections.map((c) => {
            const status = c.connectionStatus ?? 'DOWN';
            return (
              <li key={c.connectionId}>
                <button
                  type="button"
                  className={`conn-mini ${activeId === c.connectionId ? 'active' : ''}`}
                  title={`${c.connectionName} · ${c.host}:${c.port} · ${statusLabel[status] ?? status}`}
                  aria-label={`Select ${c.connectionName}, ${c.host}:${c.port}, ${statusLabel[status] ?? status}`}
                  aria-current={activeId === c.connectionId ? 'true' : undefined}
                  data-tooltip={`${c.connectionName} · ${c.host}:${c.port}`}
                  onClick={() => onSelect(c.connectionId)}
                >
                  <span className="conn-avatar" aria-hidden="true">{c.connectionName.charAt(0).toUpperCase()}</span>
                  <span className={`status-dot ${status.toLowerCase()}`} aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
        <div className="sidebar-footer">
          <button
            className="theme-toggle"
            title="Toggle theme"
            aria-label={theme === 'dark' ? 'Light mode' : 'Dark mode'}
            data-tooltip={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            onClick={onToggleTheme}
          >
            {theme === 'dark' ? <SunIcon size={18} /> : <MoonIcon size={18} />}
          </button>
        </div>
      </aside>
    );
  }

  return (
    <aside className="sidebar" style={{ width }}>
      <div className="sidebar-brand">
        <span className="brand-mark">
          <DatabaseIcon size={20} />
        </span>
        <div className="brand-text">
          <span className="brand-name">RedMo</span>
          <span className="brand-tag">Redis Manager</span>
        </div>
        <button
          className="sidebar-toggle"
          title="Collapse sidebar"
          aria-label="Collapse sidebar"
          data-tooltip="Collapse sidebar"
          onClick={onToggleCollapsed}
        >
          <ChevronLeftIcon size={18} />
        </button>
      </div>

      <button className="btn btn-primary btn-block" onClick={onNew}>
        <PlusIcon size={16} />
        New connection
      </button>

      <div className="sidebar-section">
        <div className="sidebar-label">
          <span>Connections</span>
          {!loading && <span className="sidebar-count">{connections.length}</span>}
        </div>
        {loading && <p className="muted sidebar-empty">Loading…</p>}
        {!loading && connections.length === 0 && (
          <p className="muted sidebar-empty">No connections yet.</p>
        )}
        <ul className="conn-list">
          {pageConnections.map((c) => {
            const status = c.connectionStatus ?? 'DOWN';
            return (
              <li key={c.connectionId} className={`conn-item ${activeId === c.connectionId ? 'active' : ''}`}>
                <button
                  type="button"
                  className="conn-open"
                  onClick={() => onSelect(c.connectionId)}
                  aria-current={activeId === c.connectionId ? 'true' : undefined}
                >
                  <span className={`status-dot ${status.toLowerCase()}`} aria-hidden="true" />
                  <span className="conn-meta">
                    <span className="conn-name">{c.connectionName}</span>
                    <span className="conn-addr">{c.host}:{c.port}</span>
                  </span>
                </button>
                <div className="conn-actions">
                  <button
                    className="icon-btn"
                    title="Edit"
                    aria-label={`Edit connection ${c.connectionName}`}
                    data-tooltip="Edit connection"
                    onClick={() => onEdit(c)}
                  >
                    <PencilIcon size={15} />
                  </button>
                  <button
                    className="icon-btn danger"
                    title="Delete"
                    aria-label={`Delete connection ${c.connectionName}`}
                    data-tooltip="Delete connection"
                    onClick={() => onDelete(c)}
                  >
                    <TrashIcon size={15} />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      {connections.length > PAGE_SIZE && (
        <div className="sidebar-pagination">
          <Pagination page={currentPage} totalPages={totalPages} onPageChange={setPage} />
        </div>
      )}

      <div className="sidebar-footer">
        <button
          className="theme-toggle"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Light mode' : 'Dark mode'}
          data-tooltip={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
        >
          {theme === 'dark' ? <SunIcon size={16} /> : <MoonIcon size={16} />}
          <span>{theme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
        </button>
      </div>
      <div
        className="sidebar-resize-handle"
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize navigation panel"
        aria-valuemin={180}
        aria-valuemax={480}
        aria-valuenow={Math.round(width)}
        tabIndex={0}
        onMouseDown={onResizeStart}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') {
            e.preventDefault();
            onResizeAdjust(-16);
          } else if (e.key === 'ArrowRight') {
            e.preventDefault();
            onResizeAdjust(16);
          }
        }}
      />
    </aside>
  );
}
