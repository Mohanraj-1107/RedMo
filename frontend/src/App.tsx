import { useCallback, useEffect, useRef, useState } from 'react';
import Sidebar from './components/Sidebar';
import ConnectionModal from './components/ConnectionModal';
import KeyBrowser from './components/KeyBrowser';
import ToastHost from './components/Toast';
import type { ToastItem } from './components/Toast';
import { PlugIcon, PencilIcon, TrashIcon, ServerIcon, DatabaseIcon } from './components/Icons';
import { listConnections, connect, deleteConnection, errorMessage } from './api';
import { useResize } from './hooks/useResize';
import type { Connection } from './types';

export type Theme = 'dark' | 'light';

export default function App() {
  const [connections, setConnections] = useState<Connection[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeId, setActiveId] = useState<number | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Connection | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const { width: sidebarWidth, startDrag: startSidebarDrag, adjust: adjustSidebarWidth } = useResize(264, 180, 480);
  const modalReturnFocus = useRef<HTMLElement | null>(null);
  const [theme, setTheme] = useState<Theme>(() => {
    try {
      return localStorage.getItem('redmo-theme') === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });
  const toastId = useRef(0);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem('redmo-theme', theme);
    } catch {
      /* ignore */
    }
  }, [theme]);

  useEffect(() => {
    if (!showModal && modalReturnFocus.current?.isConnected) {
      modalReturnFocus.current.focus();
      modalReturnFocus.current = null;
    }
  }, [showModal]);

  const notify = useCallback((type: ToastItem['type'], message: string) => {
    const id = ++toastId.current;
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      setConnections(await listConnections());
    } catch (e) {
      notify('error', errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const active = connections.find((c) => c.connectionId === activeId) ?? null;

  function openConnectionModal(connection: Connection | null) {
    modalReturnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setEditing(connection);
    setShowModal(true);
  }

  async function handleConnect() {
    if (!active) return;
    setBusy(true);
    try {
      const r = await connect(active.connectionId);
      notify(r.reachable ? 'success' : 'error', r.reachable ? `Connected to ${active.connectionName}` : `Connection failed: ${r.message ?? 'unreachable'}`);
      await refresh();
    } catch (e) {
      notify('error', errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(c: Connection) {
    if (!window.confirm(`Delete connection "${c.connectionName}"?`)) return;
    try {
      await deleteConnection(c.connectionId);
      notify('success', 'Connection deleted');
      if (activeId === c.connectionId) setActiveId(null);
      await refresh();
    } catch (e) {
      notify('error', errorMessage(e));
    }
  }

  return (
    <div className="shell">
      <Sidebar
        connections={connections}
        activeId={activeId}
        loading={loading}
        theme={theme}
        collapsed={collapsed}
        width={sidebarWidth}
        onResizeStart={startSidebarDrag}
        onResizeAdjust={adjustSidebarWidth}
        onToggleCollapsed={() => setCollapsed((c) => !c)}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        onSelect={setActiveId}
        onNew={() => openConnectionModal(null)}
        onEdit={(c) => openConnectionModal(c)}
        onDelete={handleDelete}
      />

      <main className="main">
        {!active ? (
          connections.length === 0 ? (
            <div className="empty-state hero">
              <div className="hero-icon">
                <DatabaseIcon size={44} />
              </div>
              <h2>Welcome to RedMo</h2>
              <p>Manage your Redis connections and browse keys in one place.</p>
              <button
                className="btn btn-primary"
                onClick={() => openConnectionModal(null)}
              >
                <ServerIcon size={16} /> Add your first connection
              </button>
            </div>
          ) : (
            <div className="empty-state hero">
              <div className="hero-icon">
                <DatabaseIcon size={40} />
              </div>
              <h2>Select a connection</h2>
              <p>Choose a connection from the sidebar to browse its keys and values.</p>
            </div>
          )
        ) : (
          <>
            <header className="main-header">
              <div className="main-title">
                <span className={`connection-state ${active.connectionStatus === 'UP' ? 'up' : active.connectionStatus === 'ISSUE' ? 'issue' : 'down'}`}>
                  <span className={`status-dot ${active.connectionStatus === 'UP' ? 'up' : active.connectionStatus === 'ISSUE' ? 'issue' : 'down'}`} />
                  {active.connectionStatus === 'UP' ? 'Connected' : active.connectionStatus === 'ISSUE' ? 'Issue' : 'Disconnected'}
                </span>
                <h2>{active.connectionName}</h2>
                <span className="muted addr">
                  {active.host}:{active.port}
                </span>
              </div>
              <div className="main-actions">
                <button className="btn btn-ghost" onClick={handleConnect} disabled={busy}>
                  <PlugIcon size={15} /> {busy ? 'Connecting…' : 'Connect'}
                </button>
                <button
                  className="icon-btn"
                  title="Edit connection"
                  aria-label={`Edit connection ${active.connectionName}`}
                  data-tooltip="Edit connection"
                  onClick={() => openConnectionModal(active)}
                >
                  <PencilIcon size={16} />
                </button>
                <button
                  className="icon-btn danger"
                  title="Delete connection"
                  aria-label={`Delete connection ${active.connectionName}`}
                  data-tooltip="Delete connection"
                  onClick={() => handleDelete(active)}
                >
                  <TrashIcon size={16} />
                </button>
              </div>
            </header>
            <KeyBrowser key={active.connectionId} connection={active} notify={notify} />
          </>
        )}
      </main>

      {showModal && (
        <ConnectionModal
          connection={editing}
          onClose={() => setShowModal(false)}
          onSaved={() => {
            setShowModal(false);
            void refresh();
          }}
          notify={notify}
        />
      )}

      <ToastHost toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
