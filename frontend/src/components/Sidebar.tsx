import { useState } from 'react';
import { DatabaseIcon, PlusIcon, PencilIcon, TrashIcon, SunIcon, MoonIcon } from './Icons';
import Pagination from './Pagination';
import type { Connection } from '../types';
import type { Theme } from '../App';

interface Props {
  connections: Connection[];
  activeId: number | null;
  loading: boolean;
  theme: Theme;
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

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <span className="brand-mark">
          <DatabaseIcon size={20} />
        </span>
        <div className="brand-text">
          <span className="brand-name">RedMo</span>
          <span className="brand-tag">Redis Manager</span>
        </div>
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
              <li
                key={c.connectionId}
                className={`conn-item ${activeId === c.connectionId ? 'active' : ''}`}
                onClick={() => onSelect(c.connectionId)}
                title={`${statusLabel[status] ?? status} · ${c.host}:${c.port}`}
              >
                <span className={`status-dot ${status.toLowerCase()}`} />
                <div className="conn-meta">
                  <span className="conn-name">{c.connectionName}</span>
                  <span className="conn-addr">{c.host}:{c.port}</span>
                </div>
                <div className="conn-actions">
                  <button
                    className="icon-btn"
                    title="Edit"
                    onClick={(e) => {
                      e.stopPropagation();
                      onEdit(c);
                    }}
                  >
                    <PencilIcon size={15} />
                  </button>
                  <button
                    className="icon-btn danger"
                    title="Delete"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDelete(c);
                    }}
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
        <button className="theme-toggle" onClick={onToggleTheme}>
          {theme === 'dark' ? <SunIcon size={16} /> : <MoonIcon size={16} />}
          <span>{theme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
        </button>
      </div>
    </aside>
  );
}
