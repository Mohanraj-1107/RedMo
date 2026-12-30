import { useEffect, useState } from 'react';
import { mutateKey, removeKey, errorMessage } from '../api';
import { CopyIcon, TrashIcon, PlusIcon, CheckIcon, PencilIcon, CloseIcon, ClockIcon, RenameIcon, DuplicateIcon } from './Icons';
import TagInput from './TagInput';
import type { KeyInfo, KeyMutationInput } from '../types';

interface Props {
  connectionId: number;
  keyName: string;
  info: KeyInfo;
  notify: (type: 'success' | 'error' | 'info', message: string) => void;
  onChanged: () => void;
  onRenamed: (newKey: string) => void;
}

type KeyAction = null | 'rename' | 'duplicate' | 'ttl';

function serialized(info: KeyInfo): string {
  if (info.type === 'string') return String(info.value ?? '');
  return JSON.stringify(info.value, null, 2);
}

function formatTtl(s: number): string {
  if (s < 0) return 'no expiry';
  if (s === 0) return 'expired';
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return m > 0 ? `${m}m ${sec}s` : `${sec}s`;
}

function isInteger(s: string): boolean {
  return /^-?\d+$/.test(s.trim());
}

function parseFields(entries: string[]): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const entry of entries) {
    const idx = entry.indexOf('=');
    if (idx <= 0) continue;
    const field = entry.slice(0, idx).trim();
    if (field) fields[field] = entry.slice(idx + 1).trim();
  }
  return fields;
}

function parseMembers(entries: string[]): { member: string; score: number }[] {
  const members: { member: string; score: number }[] = [];
  for (const entry of entries) {
    const idx = entry.indexOf('=');
    if (idx <= 0) continue;
    const member = entry.slice(0, idx).trim();
    const score = Number(entry.slice(idx + 1).trim());
    if (member && !Number.isNaN(score)) members.push({ member, score });
  }
  return members;
}

export default function ValueInspector({ connectionId, keyName, info, notify, onChanged, onRenamed }: Props) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);

  // multi-add tag values
  const [listValues, setListValues] = useState<string[]>([]);
  const [setValues, setSetValues] = useState<string[]>([]);
  const [hashEntries, setHashEntries] = useState<string[]>([]);
  const [zsetEntries, setZsetEntries] = useState<string[]>([]);

  // key-level actions
  const [action, setAction] = useState<KeyAction>(null);
  const [actionValue, setActionValue] = useState('');
  const [incrAmount, setIncrAmount] = useState('1');

  // live TTL countdown
  const [ttlRemaining, setTtlRemaining] = useState<number | null>(null);
  useEffect(() => {
    if (!info || info.ttl < 0) {
      setTtlRemaining(info?.ttl ?? null);
      return;
    }
    setTtlRemaining(info.ttl);
    const id = setInterval(() => {
      setTtlRemaining((t) => (t !== null && t > 0 ? t - 1 : t));
    }, 1000);
    return () => clearInterval(id);
  }, [info]);

  async function run(op: KeyMutationInput, success: string) {
    setBusy(true);
    try {
      await mutateKey(connectionId, op);
      notify('success', success);
      onChanged();
    } catch (e) {
      notify('error', errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  function startAction(a: KeyAction, value: string) {
    setAction(a);
    setActionValue(value);
  }

  async function doRename() {
    const newName = actionValue.trim();
    if (!newName || newName === keyName) {
      setAction(null);
      return;
    }
    setBusy(true);
    try {
      await mutateKey(connectionId, { key: keyName, op: 'rename', newKey: newName });
      notify('success', `Renamed to "${newName}"`);
      setAction(null);
      onRenamed(newName);
    } catch (e) {
      notify('error', errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function doDuplicate() {
    const dest = actionValue.trim();
    if (!dest) {
      notify('error', 'Enter a destination key name');
      return;
    }
    setBusy(true);
    try {
      await mutateKey(connectionId, { key: keyName, op: 'copy', newKey: dest });
      notify('success', `Duplicated to "${dest}"`);
      setAction(null);
      onChanged();
    } catch (e) {
      notify('error', errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function doExpire() {
    const secs = Number(actionValue);
    if (!actionValue || Number.isNaN(secs) || secs <= 0) {
      notify('error', 'Enter a positive number of seconds');
      return;
    }
    setBusy(true);
    try {
      await mutateKey(connectionId, { key: keyName, op: 'expire', ttl: secs });
      notify('success', `TTL set to ${secs}s`);
      setAction(null);
      onChanged();
    } catch (e) {
      notify('error', errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function doPersist() {
    setBusy(true);
    try {
      await mutateKey(connectionId, { key: keyName, op: 'persist' });
      notify('success', 'Expiry removed');
      setAction(null);
      onChanged();
    } catch (e) {
      notify('error', errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(serialized(info));
      notify('info', 'Copied to clipboard');
    } catch {
      notify('error', 'Copy failed');
    }
  }

  async function handleDeleteKey() {
    if (!window.confirm(`Delete key "${keyName}"?`)) return;
    try {
      await removeKey(connectionId, keyName);
      notify('success', `Key "${keyName}" deleted`);
      onChanged();
    } catch (e) {
      notify('error', errorMessage(e));
    }
  }

  function startEdit() {
    setDraft(String(info.value ?? ''));
    setEditing(true);
  }

  async function saveEdit() {
    await run({ key: keyName, op: 'set', value: draft, ttl: info.ttl > 0 ? info.ttl : undefined }, `Value of "${keyName}" updated`);
    setEditing(false);
  }

  function pushList(side: 'lpush' | 'rpush') {
    if (listValues.length === 0) {
      notify('error', 'Add at least one element');
      return;
    }
    const n = listValues.length;
    run({ key: keyName, op: side, values: listValues }, `${side === 'lpush' ? 'Prepended' : 'Appended'} ${n} element(s)`).then(() => setListValues([]));
  }

  function addSet() {
    if (setValues.length === 0) {
      notify('error', 'Add at least one member');
      return;
    }
    const n = setValues.length;
    run({ key: keyName, op: 'sadd', values: setValues }, `Added ${n} member(s) to set`).then(() => setSetValues([]));
  }

  function setHashFields() {
    const fields = parseFields(hashEntries);
    if (Object.keys(fields).length === 0) {
      notify('error', 'Add fields as "field=value"');
      return;
    }
    const n = Object.keys(fields).length;
    run({ key: keyName, op: 'hset', hashFields: fields }, `Set ${n} field(s)`).then(() => setHashEntries([]));
  }

  function addZsetMembers() {
    const members = parseMembers(zsetEntries);
    if (members.length === 0) {
      notify('error', 'Add members as "member=score"');
      return;
    }
    run({ key: keyName, op: 'zadd', zsetMembers: members }, `Added ${members.length} member(s)`).then(() => setZsetEntries([]));
  }

  const numeric = info.type === 'string' && isInteger(String(info.value ?? ''));

  return (
    <div className="value-inner">
      <div className="value-head">
        <div className="value-title">
          <span className="mono value-key">{keyName}</span>
          <span className={`badge type-${info.type}`}>{info.type}</span>
        </div>
        <div className="value-actions">
          <button
            className="ttl-btn"
            title="Set or remove key expiry"
            aria-label={`Set or remove expiry; current TTL ${formatTtl(ttlRemaining ?? info.ttl)}`}
            onClick={() => startAction('ttl', info.ttl > 0 ? String(info.ttl) : '')}
          >
            <ClockIcon size={13} /> {formatTtl(ttlRemaining ?? info.ttl)}
          </button>
          <button className="icon-btn" title="Rename key" aria-label="Rename key" data-tooltip="Rename key" onClick={() => startAction('rename', keyName)}>
            <RenameIcon size={15} />
          </button>
          <button className="icon-btn" title="Duplicate key" aria-label="Duplicate key" data-tooltip="Duplicate key" onClick={() => startAction('duplicate', `${keyName}-copy`)}>
            <DuplicateIcon size={15} />
          </button>
          <button className="icon-btn" title="Copy value" aria-label="Copy value" data-tooltip="Copy value" onClick={handleCopy}>
            <CopyIcon size={15} />
          </button>
          <button className="icon-btn danger" title="Delete key" aria-label="Delete key" data-tooltip="Delete key" onClick={handleDeleteKey}>
            <TrashIcon size={15} />
          </button>
        </div>
      </div>

      {action && (
        <div className="key-action-panel">
          {action === 'rename' && (
            <>
              <input value={actionValue} onChange={(e) => setActionValue(e.target.value)} placeholder="New key name" autoFocus />
              <button className="btn btn-primary btn-sm" disabled={busy} onClick={doRename}>Rename</button>
            </>
          )}
          {action === 'duplicate' && (
            <>
              <input value={actionValue} onChange={(e) => setActionValue(e.target.value)} placeholder="New key name" autoFocus />
              <button className="btn btn-primary btn-sm" disabled={busy} onClick={doDuplicate}>Duplicate</button>
            </>
          )}
          {action === 'ttl' && (
            <>
              <input type="number" value={actionValue} onChange={(e) => setActionValue(e.target.value)} placeholder="Seconds" autoFocus />
              <button className="btn btn-primary btn-sm" disabled={busy} onClick={doExpire}>Set TTL</button>
              <button className="btn btn-ghost btn-sm" disabled={busy} onClick={doPersist}>Persist</button>
            </>
          )}
          <button className="btn btn-ghost btn-sm" onClick={() => setAction(null)}>Cancel</button>
        </div>
      )}

      {info.type === 'string' && (
        <div className="type-view">
          {editing ? (
            <div className="edit-value">
              <textarea rows={8} value={draft} onChange={(e) => setDraft(e.target.value)} autoFocus />
              <div className="edit-actions">
                <button className="btn btn-ghost btn-sm" onClick={() => setEditing(false)}>
                  <CloseIcon size={14} /> Cancel
                </button>
                <button className="btn btn-primary btn-sm" onClick={saveEdit} disabled={busy}>
                  <CheckIcon size={14} /> Save
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="value-body">
                {String(info.value ?? '') === '' ? (
                  <p className="muted">(empty string)</p>
                ) : (
                  <pre className="mono string-value">{String(info.value)}</pre>
                )}
              </div>
              <div className="op-row">
                <button className="btn btn-ghost btn-sm" onClick={startEdit}>
                  <PencilIcon size={14} /> Edit value
                </button>
              </div>
              {numeric && (
                <div className="op-row numeric-ops">
                  <button className="btn btn-sm" disabled={busy} onClick={() => run({ key: keyName, op: 'incr', amount: 1 }, 'Incremented by 1')}>+1</button>
                  <button className="btn btn-sm" disabled={busy} onClick={() => run({ key: keyName, op: 'decr', amount: 1 }, 'Decremented by 1')}>−1</button>
                  <input
                    className="incr-amount"
                    type="number"
                    aria-label="Increment or decrement amount"
                    value={incrAmount}
                    onChange={(e) => setIncrAmount(e.target.value)}
                  />
                  <button className="btn btn-sm" disabled={busy} onClick={() => run({ key: keyName, op: 'incr', amount: parseInt(incrAmount, 10) || 1 }, `Incremented by ${parseInt(incrAmount, 10) || 1}`)}>+n</button>
                  <button className="btn btn-sm" disabled={busy} onClick={() => run({ key: keyName, op: 'decr', amount: parseInt(incrAmount, 10) || 1 }, `Decremented by ${parseInt(incrAmount, 10) || 1}`)}>−n</button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {info.type === 'list' && (
        <div className="type-view">
          <div className="value-body">
            {(info.value as string[]).length === 0 ? (
              <p className="muted">(empty list)</p>
            ) : (
              <ol className="list-values">
                {(info.value as string[]).map((v, i) => (
                  <li key={i}>
                    <span className="idx">{i}</span>
                    <span className="mono">{v}</span>
                    <button
                      className="icon-btn danger"
                      title="Remove element"
                      aria-label={`Remove list element ${i}`}
                      data-tooltip="Remove element"
                      disabled={busy}
                      onClick={() => run({ key: keyName, op: 'lrem', values: [v] }, `Removed "${v}" from list`)}
                    >
                      <TrashIcon size={14} />
                    </button>
                  </li>
                ))}
              </ol>
            )}
          </div>
          <div className="op-col">
            <TagInput
              values={listValues}
              onChange={setListValues}
              placeholder="Add elements — press Enter"
              allowDuplicates
              disabled={busy}
            />
            <div className="op-row">
              <button className="btn btn-sm" disabled={busy} onClick={() => pushList('lpush')}>
                Prepend
              </button>
              <button className="btn btn-primary btn-sm" disabled={busy} onClick={() => pushList('rpush')}>
                <PlusIcon size={14} /> Append
              </button>
            </div>
          </div>
        </div>
      )}

      {info.type === 'set' && (
        <div className="type-view">
          <div className="value-body">
            {(info.value as string[]).length === 0 ? (
              <p className="muted">(empty set)</p>
            ) : (
              <div className="chip-cloud">
                {(info.value as string[]).map((m) => (
                  <span className="chip" key={m}>
                    <span className="mono">{m}</span>
                    <button
                      className="chip-x"
                      disabled={busy}
                      data-tooltip="Remove member"
                      aria-label={`Remove set member ${m}`}
                      title={`Remove set member ${m}`}
                      onClick={() => run({ key: keyName, op: 'srem', values: [m] }, `Removed "${m}" from set`)}
                    >
                      <CloseIcon size={12} />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
          <div className="op-col">
            <TagInput
              values={setValues}
              onChange={setSetValues}
              placeholder="Add members — press Enter"
              disabled={busy}
            />
            <button className="btn btn-primary btn-sm" disabled={busy} onClick={addSet}>
              <PlusIcon size={14} /> Add members
            </button>
          </div>
        </div>
      )}

      {info.type === 'hash' && (
        <div className="type-view">
          <div className="value-body">
            {Object.keys(info.value as Record<string, string>).length === 0 ? (
              <p className="muted">(empty hash)</p>
            ) : (
              <div className="kv-table">
                {Object.entries(info.value as Record<string, string>).map(([f, v]) => (
                  <div className="kv-row" key={f}>
                    <span className="kv-key mono">{f}</span>
                    <span className="mono">{v}</span>
                    <button
                      className="icon-btn danger"
                      title={`Delete hash field ${f}`}
                      aria-label={`Delete hash field ${f}`}
                      data-tooltip="Delete field"
                      disabled={busy}
                      onClick={() => run({ key: keyName, op: 'hdel', values: [f] }, `Deleted field "${f}"`)}
                    >
                      <TrashIcon size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="op-col">
            <TagInput
              values={hashEntries}
              onChange={setHashEntries}
              placeholder='Add fields "field=value" — press Enter'
              disabled={busy}
            />
            <button className="btn btn-primary btn-sm" disabled={busy} onClick={setHashFields}>
              <PlusIcon size={14} /> Set fields
            </button>
          </div>
        </div>
      )}

      {info.type === 'zset' && (
        <div className="type-view">
          <div className="value-body">
            {(info.value as { member: string; score: number }[]).length === 0 ? (
              <p className="muted">(empty sorted set)</p>
            ) : (
              <div className="kv-table">
                {(info.value as { member: string; score: number }[]).map((s) => (
                  <div className="kv-row" key={s.member}>
                    <span className="kv-key mono">{s.member}</span>
                    <span className="score">{s.score}</span>
                    <button
                      className="icon-btn danger"
                      title={`Remove sorted-set member ${s.member}`}
                      aria-label={`Remove sorted-set member ${s.member}`}
                      data-tooltip="Remove member"
                      disabled={busy}
                      onClick={() => run({ key: keyName, op: 'zrem', values: [s.member] }, `Removed "${s.member}"`)}
                    >
                      <TrashIcon size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="op-col">
            <TagInput
              values={zsetEntries}
              onChange={setZsetEntries}
              placeholder='Add members "member=score" — press Enter'
              disabled={busy}
            />
            <button className="btn btn-primary btn-sm" disabled={busy} onClick={addZsetMembers}>
              <PlusIcon size={14} /> Add members
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
