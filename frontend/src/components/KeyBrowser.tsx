import { useCallback, useEffect, useRef, useState } from 'react';
import { listKeys, getKey, removeKey, deleteKeys, errorMessage } from '../api';
import { RefreshIcon, SearchIcon, PlusIcon, FileIcon, TrashIcon, CheckSquareIcon, CloseIcon } from './Icons';
import AddKeyModal from './AddKeyModal';
import ValueInspector from './ValueInspector';
import Pagination from './Pagination';
import { useResize } from '../hooks/useResize';
import type { Connection, KeyEntry, KeyInfo } from '../types';

interface Props {
  connection: Connection;
  notify: (type: 'success' | 'error' | 'info', message: string) => void;
}

const PAGE_SIZE = 50;

export default function KeyBrowser({ connection, notify }: Props) {
  const [keys, setKeys] = useState<KeyEntry[]>([]);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [info, setInfo] = useState<KeyInfo | null>(null);
  const [loadingKeys, setLoadingKeys] = useState(false);
  const [loadingValue, setLoadingValue] = useState(false);
  const [error, setError] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedForDelete, setSelectedForDelete] = useState<Set<string>>(new Set());
  const addKeyTrigger = useRef<HTMLButtonElement>(null);
  const restoreAddFocus = useRef(false);
  const { width: keysWidth, startDrag: startKeysDrag, adjust: adjustKeysWidth } = useResize(340, 220, 720);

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

  useEffect(() => {
    if (!showAdd && restoreAddFocus.current) {
      restoreAddFocus.current = false;
      addKeyTrigger.current?.focus();
    }
  }, [showAdd]);

  const term = search.trim().toLowerCase();
  const filtered = keys.filter((k) => {
    const matchSearch = !term || k.name.toLowerCase().includes(term);
    const matchType = !typeFilter || k.type === typeFilter;
    return matchSearch && matchType;
  });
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
    }
    await refreshKeys();
  }

  async function handleRenamed(newKey: string) {
    setSelected(newKey);
    await refreshKeys();
    await openKey(newKey);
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
      setSelectedForDelete((prev) => {
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
      await refreshKeys();
    } catch (e) {
      notify('error', errorMessage(e));
    }
  }

  function toggleSelect(name: string, checked: boolean) {
    setSelectedForDelete((prev) => {
      const next = new Set(prev);
      if (checked) next.add(name);
      else next.delete(name);
      return next;
    });
  }

  async function handleBatchDelete() {
    const keysToDelete = Array.from(selectedForDelete);
    if (keysToDelete.length === 0) return;
    if (!window.confirm(`Delete ${keysToDelete.length} key(s)?`)) return;
    try {
      await deleteKeys(connection.connectionId, keysToDelete);
      notify('success', `Deleted ${keysToDelete.length} key(s)`);
      if (selected && selectedForDelete.has(selected)) {
        setSelected(null);
        setInfo(null);
      }
      setSelectedForDelete(new Set());
      await refreshKeys();
    } catch (e) {
      notify('error', errorMessage(e));
    }
  }

  return (
    <div className="browser" style={{ gridTemplateColumns: `${keysWidth}px 4px 1fr` }}>
      <div className="keys-col">
        <div className="keys-toolbar">
          <div className="search-box" role="search" aria-label="Key search">
            <SearchIcon size={15} />
            <input
              value={search}
              aria-label="Search keys"
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape' && search) {
                  setSearch('');
                  setPage(0);
                }
              }}
              placeholder="Search keys…"
            />
            {search && (
              <button
                className="search-clear"
                onClick={() => setSearch('')}
                aria-label="Clear key search"
                title="Clear search"
                data-tooltip="Clear search"
              >
                <CloseIcon size={13} />
              </button>
            )}
          </div>
          <select
            className="type-filter"
            value={typeFilter}
            aria-label="Filter keys by data type"
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(0);
            }}
            title="Filter by type"
          >
            <option value="">All types</option>
            <option value="string">String</option>
            <option value="list">List</option>
            <option value="set">Set</option>
            <option value="hash">Hash</option>
            <option value="zset">Sorted Set</option>
          </select>
          <button
            className={`icon-btn ${selectMode ? 'active' : ''}`}
            title={selectMode ? 'Exit select mode' : 'Select multiple keys'}
            aria-label={selectMode ? 'Exit multiple key selection' : 'Select multiple keys'}
            aria-pressed={selectMode}
            data-tooltip={selectMode ? 'Exit selection mode' : 'Select multiple keys'}
            onClick={() => {
              setSelectMode((m) => {
                if (m) setSelectedForDelete(new Set());
                return !m;
              });
            }}
          >
            <CheckSquareIcon size={16} />
          </button>
          <button className="icon-btn" title="Refresh keys" aria-label="Refresh keys" data-tooltip="Refresh keys" onClick={refreshKeys}>
            <RefreshIcon size={16} />
          </button>
          <button
            ref={addKeyTrigger}
            className="btn btn-primary btn-sm"
            onClick={() => {
              restoreAddFocus.current = true;
              setShowAdd(true);
            }}
          >
            <PlusIcon size={14} /> Add
          </button>
        </div>

        {!loadingKeys && (term || typeFilter) && (
          <div className="search-result-count" role="status" aria-live="polite">
            {filtered.length} {filtered.length === 1 ? 'key' : 'keys'}
            {term ? ` matching “${search.trim()}”` : ''}
            {typeFilter ? ` · ${typeFilter}` : ''}
          </div>
        )}

        {selectMode && selectedForDelete.size > 0 && (
          <div className="selection-bar">
            <span className="muted">{selectedForDelete.size} selected</span>
            <button className="btn btn-danger btn-sm" onClick={handleBatchDelete}>
              <TrashIcon size={14} /> Delete
            </button>
            <button className="btn btn-ghost btn-sm" onClick={() => setSelectedForDelete(new Set())}>
              Clear
            </button>
          </div>
        )}

        {error && <div className="inline-error" role="alert">{error}</div>}

        <ul className="key-list">
          {loadingKeys && <li className="muted key-empty" role="status" aria-live="polite">Loading keys…</li>}
          {!loadingKeys && keys.length === 0 && <li className="muted key-empty">No keys in this database.</li>}
          {!loadingKeys && keys.length > 0 && filtered.length === 0 && (
            <li className="muted key-empty">No keys match.</li>
          )}
          {pageKeys.map((k) => (
            <li key={k.name} className={selected === k.name ? 'active' : ''}>
              {selectMode && (
                <input
                  type="checkbox"
                  className="key-check"
                  checked={selectedForDelete.has(k.name)}
                  onChange={(e) => toggleSelect(k.name, e.target.checked)}
                  aria-label={`Select key ${k.name} for deletion`}
                />
              )}
              <button
                type="button"
                className="key-open"
                onClick={() => openKey(k.name)}
                aria-pressed={selected === k.name}
              >
                <FileIcon size={14} />
                <span className="mono key-name">{k.name}</span>
                <span className={`badge key-type type-${k.type}`}>{k.type}</span>
              </button>
              <button
                className="icon-btn danger key-del"
                title="Delete key"
                aria-label={`Delete key ${k.name}`}
                data-tooltip="Delete key"
                onClick={() => void handleDeleteFromList(k.name)}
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

      <div
        className="resize-handle"
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize key list and value panel"
        aria-valuemin={220}
        aria-valuemax={720}
        aria-valuenow={Math.round(keysWidth)}
        tabIndex={0}
        onMouseDown={startKeysDrag}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') {
            e.preventDefault();
            adjustKeysWidth(-16);
          } else if (e.key === 'ArrowRight') {
            e.preventDefault();
            adjustKeysWidth(16);
          }
        }}
      />

      <div className="value-col">
        {!selected && (
          <div className="empty-state">
            <FileIcon size={40} />
            <p>Select a key to inspect its value</p>
          </div>
        )}

        {selected && loadingValue && <p className="muted value-loading" role="status" aria-live="polite">Loading value…</p>}

        {selected && !loadingValue && info && (
          <ValueInspector
            connectionId={connection.connectionId}
            keyName={selected}
            info={info}
            notify={notify}
            onChanged={handleChanged}
            onRenamed={handleRenamed}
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
