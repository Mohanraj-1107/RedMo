import { useCallback, useEffect, useRef, useState } from 'react';
import Sidebar from './components/Sidebar';
import ConnectionModal from './components/ConnectionModal';
import KeyBrowser from './components/KeyBrowser';
import StatsPage from './components/StatsPage';
import ToastHost from './components/Toast';
import type { ToastItem } from './components/Toast';
import { PlugIcon, PlugOffIcon, PencilIcon, TrashIcon, ServerIcon, DatabaseIcon, ChartIcon, FileIcon } from './components/Icons';
import { listConnections, connect, deleteConnection, errorMessage } from './api';
import { useResize } from './hooks/useResize';
import type { Connection } from './types';

export type Theme = 'dark' | 'light';

export default function App() {
  const [connections, setConnections] = useState<Connection[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeId, setActiveId] = useState<number | null>(null);
  const [activePage, setActivePage] = useState<'keys' | 'stats'>('keys');
  const [connectedId, setConnectedId] = useState<number | null>(null);
  const [connectionIssueId, setConnectionIssueId] = useState<number | null>(null);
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
  const isConnected = active !== null && connectedId === active.connectionId;
  const activeStatus = isConnected ? 'UP' : active && connectionIssueId === active.connectionId ? 'ISSUE' : 'DOWN';
  const sidebarConnections = connections.map((connection) => ({
    ...connection,
    connectionStatus:
      connection.connectionId === connectedId
        ? 'UP' as const
        : connection.connectionId === connectionIssueId
          ? 'ISSUE' as const
          : 'DOWN' as const,
  }));

  function selectConnection(connectionId: number) {
    if (connectionId !== activeId) {
      setConnectedId(null);
      setConnectionIssueId(null);
      setActivePage('keys');
    }
    setActiveId(connectionId);
  }

  function disconnect() {
    setConnectedId(null);
    setConnectionIssueId(null);
    setActivePage('keys');
    notify('info', 'Disconnected from Redis');
  }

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
      setConnectedId(r.reachable ? active.connectionId : null);
      setConnectionIssueId(r.reachable ? null : active.connectionId);
      notify(r.reachable ? 'success' : 'error', r.reachable ? `Connected to ${active.connectionName}` : `Connection failed: ${r.message ?? 'unreachable'}`);
      await refresh();
    } catch (e) {
      setConnectedId(null);
      setConnectionIssueId(active.connectionId);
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
      if (activeId === c.connectionId) {
        setActiveId(null);
        setConnectedId(null);
        setConnectionIssueId(null);
      }
      await refresh();
    } catch (e) {
      notify('error', errorMessage(e));
    }
  }

  return (
    <div className="shell">
      <Sidebar
        connections={sidebarConnections}
        activeId={activeId}
        loading={loading}
        theme={theme}
        collapsed={collapsed}
        width={sidebarWidth}
        onResizeStart={startSidebarDrag}
        onResizeAdjust={adjustSidebarWidth}
        onToggleCollapsed={() => setCollapsed((c) => !c)}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        onSelect={selectConnection}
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
                <span className={`connection-state ${activeStatus === 'UP' ? 'up' : activeStatus === 'ISSUE' ? 'issue' : 'down'}`}>
                  <span className={`status-dot ${activeStatus === 'UP' ? 'up' : activeStatus === 'ISSUE' ? 'issue' : 'down'}`} />
                  {activeStatus === 'UP' ? 'Connected' : activeStatus === 'ISSUE' ? 'Connection issue' : 'Disconnected'}
                </span>
                <h2>{active.connectionName}</h2>
                <span className="muted addr">
                  {active.host}:{active.port}
                </span>
              </div>
              <div className="main-actions">
                {isConnected && activePage === 'keys' && (
                  <button className="btn btn-ghost" onClick={() => setActivePage('stats')}>
                    <ChartIcon size={15} /> Metrics
                  </button>
                )}
                {isConnected && activePage === 'stats' && (
                  <button className="btn btn-ghost" onClick={() => setActivePage('keys')}>
                    <FileIcon size={15} /> Keys
                  </button>
                )}
                {busy ? (
                  <button className="btn btn-ghost" disabled>
                    <PlugIcon size={15} /> Connecting…
                  </button>
                ) : isConnected ? (
                  <button className="btn btn-ghost" onClick={disconnect}>
                    <PlugOffIcon size={15} /> Disconnect
                  </button>
                ) : (
                  <button className="btn btn-primary" onClick={handleConnect}>
                    <PlugIcon size={15} /> Connect
                  </button>
                )}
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
            {!isConnected ? (
              <div className="empty-state hero connection-gate">
                <div className="hero-icon">
                  <DatabaseIcon size={38} />
                </div>
                <h2>{activeStatus === 'ISSUE' ? 'Connection needs attention' : 'Connect to Redis'}</h2>
                <p>
                  {activeStatus === 'ISSUE'
                    ? 'The last connection attempt failed. Check the profile and try again.'
                    : 'Selecting a saved profile does not connect to Redis. Click Connect above to browse keys and metrics.'}
                </p>
              </div>
            ) : activePage === 'keys' ? (
              <KeyBrowser key={active.connectionId} connection={active} notify={notify} />
            ) : (
              <StatsPage key={active.connectionId} connection={active} />
            )}
          </>
        )}
      </main>

      {showModal && (
        <ConnectionModal
          connection={editing}
          onClose={() => setShowModal(false)}
          onSaved={() => {
            if (editing?.connectionId === activeId) {
              setConnectedId(null);
              setConnectionIssueId(null);
            }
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
