import { useCallback, useEffect, useState } from 'react';
import { listKeys, getKey, removeKey, errorMessage } from '../api';
import { RefreshIcon, SearchIcon, PlusIcon, FileIcon, TrashIcon } from './Icons';
import AddKeyModal from './AddKeyModal';
import ValueInspector from './ValueInspector';
import Pagination from './Pagination';
import type { Connection, KeyEntry, KeyInfo } from '../types';

interface Props {
  connection: Connection;
  notify: (type: 'success' | 'error' | 'info', message: string) => void;
}

const PAGE_SIZE = 50;

export default function KeyBrowser({ connection, notify }: Props) {
  const [keys, setKeys] = useState<KeyEntry[]>([]);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [info, setInfo] = useState<KeyInfo | null>(null);
  const [loadingKeys, setLoadingKeys] = useState(false);
  const [loadingValue, setLoadingValue] = useState(false);
  const [error, setError] = useState('');
  const [showAdd, setShowAdd] = useState(false);

  const refreshKeys = useCallback(async () => {
    setLoadingKeys(true);
    setError('');
    try {
      setKeys(await listKeys(connection.connectionId));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoadingKeys(false);
    }
  }, [connection.connectionId]);

  useEffect(() => {
    void refreshKeys();
  }, [refreshKeys]);

  const term = search.trim().toLowerCase();
  const filtered = term ? keys.filter((k) => k.name.toLowerCase().includes(term)) : keys;
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages - 1);
  const pageKeys = filtered.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE);

  async function openKey(key: string) {
    setSelected(key);
    setLoadingValue(true);
    setError('');
    try {
      setInfo(await getKey(connection.connectionId, key));
    } catch (e) {
      setInfo(null);
      setError(errorMessage(e));
    } finally {
      setLoadingValue(false);
    }
  }

  async function handleChanged() {
    if (!selected) {
      await refreshKeys();
      return;
    }
    try {
      setInfo(await getKey(connection.connectionId, selected));
    } catch {
      setInfo(null);
      setSelected(null);
      await refreshKeys();
    }
  }

  async function handleCreated(keyName: string) {
    setShowAdd(false);
    await refreshKeys();
    await openKey(keyName);
  }

  async function handleDeleteFromList(key: string) {
    try {
      await removeKey(connection.connectionId, key);
      notify('success', `Key "${key}" deleted`);
      if (selected === key) {
        setSelected(null);
        setInfo(null);
      }
      await refreshKeys();
    } catch (e) {
      notify('error', errorMessage(e));
    }
  }

  return (
    <div className="browser">
      <div className="keys-col">
        <div className="keys-toolbar">
          <div className="search-box">
            <SearchIcon size={15} />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
              placeholder="Search keys…"
            />
            {search && (
              <button className="search-clear" onClick={() => setSearch('')} aria-label="Clear search">
                ×
              </button>
            )}
          </div>
          <button className="icon-btn" title="Refresh" onClick={refreshKeys}>
            <RefreshIcon size={16} />
          </button>
          <button className="btn btn-primary btn-sm" onClick={() => setShowAdd(true)}>
            <PlusIcon size={14} /> Add
          </button>
        </div>

        {error && <div className="inline-error">{error}</div>}

        <ul className="key-list">
          {loadingKeys && <li className="muted key-empty">Loading…</li>}
          {!loadingKeys && keys.length === 0 && <li className="muted key-empty">No keys in this database.</li>}
          {!loadingKeys && keys.length > 0 && filtered.length === 0 && (
            <li className="muted key-empty">No keys match "{search}".</li>
          )}
          {pageKeys.map((k) => (
            <li key={k.name} className={selected === k.name ? 'active' : ''} onClick={() => openKey(k.name)}>
              <FileIcon size={14} />
              <span className="mono key-name">{k.name}</span>
              <span className={`badge key-type type-${k.type}`}>{k.type}</span>
              <button
                className="icon-btn danger key-del"
                title="Delete key"
                onClick={(e) => {
                  e.stopPropagation();
                  void handleDeleteFromList(k.name);
                }}
              >
                <TrashIcon size={14} />
              </button>
            </li>
          ))}
        </ul>

        {!loadingKeys && filtered.length > PAGE_SIZE && (
          <div className="keys-footer">
            <span className="muted keys-count">{filtered.length} keys</span>
            <Pagination page={currentPage} totalPages={totalPages} onPageChange={setPage} />
          </div>
        )}
      </div>

      <div className="value-col">
        {!selected && (
          <div className="empty-state">
            <FileIcon size={40} />
            <p>Select a key to inspect its value</p>
          </div>
        )}

        {selected && loadingValue && <p className="muted value-loading">Loading value…</p>}

        {selected && !loadingValue && info && (
          <ValueInspector
            connectionId={connection.connectionId}
            keyName={selected}
            info={info}
            notify={notify}
            onChanged={handleChanged}
          />
        )}

        {selected && !loadingValue && !info && !error && <p className="muted value-loading">Key not found.</p>}
      </div>

      {showAdd && (
        <AddKeyModal
          connectionId={connection.connectionId}
          onClose={() => setShowAdd(false)}
          onCreated={handleCreated}
          notify={notify}
        />
      )}
    </div>
  );
}
