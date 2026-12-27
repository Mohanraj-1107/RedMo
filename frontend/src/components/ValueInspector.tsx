import { useState } from 'react';
import { mutateKey, removeKey, errorMessage } from '../api';
import { CopyIcon, TrashIcon, PlusIcon, CheckIcon, PencilIcon, CloseIcon } from './Icons';
import type { KeyInfo, KeyMutationInput } from '../types';

interface Props {
  connectionId: number;
  keyName: string;
  info: KeyInfo;
  notify: (type: 'success' | 'error' | 'info', message: string) => void;
  onChanged: () => void;
}

function serialized(info: KeyInfo): string {
  if (info.type === 'string') return String(info.value ?? '');
  return JSON.stringify(info.value, null, 2);
}

export default function ValueInspector({ connectionId, keyName, info, notify, onChanged }: Props) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);

  // add-operation inputs
  const [listValue, setListValue] = useState('');
  const [setValue, setSetValue] = useState('');
  const [hashField, setHashField] = useState('');
  const [hashValue, setHashValue] = useState('');
  const [zMember, setZMember] = useState('');
  const [zScore, setZScore] = useState('');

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

  return (
    <div className="value-inner">
      <div className="value-head">
        <div className="value-title">
          <span className="mono value-key">{keyName}</span>
          <span className={`badge type-${info.type}`}>{info.type}</span>
        </div>
        <div className="value-actions">
          <span className="ttl">{info.ttl === -1 ? 'no expiry' : `TTL ${info.ttl}s`}</span>
          <button className="icon-btn" title="Copy" onClick={handleCopy}>
            <CopyIcon size={15} />
          </button>
          <button className="icon-btn danger" title="Delete key" onClick={handleDeleteKey}>
            <TrashIcon size={15} />
          </button>
        </div>
      </div>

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
          <div className="op-row">
            <input value={listValue} onChange={(e) => setListValue(e.target.value)} placeholder="New element" />
            <button
              className="btn btn-sm"
              disabled={busy || !listValue.trim()}
              onClick={() => {
                const v = listValue.trim();
                run({ key: keyName, op: 'lpush', values: [v] }, `Prepend "${v}" to list`).then(() => setListValue(''));
              }}
            >
              Prepend
            </button>
            <button
              className="btn btn-primary btn-sm"
              disabled={busy || !listValue.trim()}
              onClick={() => {
                const v = listValue.trim();
                run({ key: keyName, op: 'rpush', values: [v] }, `Append "${v}" to list`).then(() => setListValue(''));
              }}
            >
              Append
            </button>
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
                      onClick={() => run({ key: keyName, op: 'srem', values: [m] }, `Removed "${m}" from set`)}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
          <div className="op-row">
            <input value={setValue} onChange={(e) => setSetValue(e.target.value)} placeholder="New member" />
            <button
              className="btn btn-primary btn-sm"
              disabled={busy || !setValue.trim()}
              onClick={() => {
                const v = setValue.trim();
                run({ key: keyName, op: 'sadd', values: [v] }, `Added "${v}" to set`).then(() => setSetValue(''));
              }}
            >
              <PlusIcon size={14} /> Add member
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
          <div className="op-row op-row-pair">
            <input value={hashField} onChange={(e) => setHashField(e.target.value)} placeholder="field" />
            <input value={hashValue} onChange={(e) => setHashValue(e.target.value)} placeholder="value" />
            <button
              className="btn btn-primary btn-sm"
              disabled={busy || !hashField.trim()}
              onClick={() => {
                const f = hashField.trim();
                run({ key: keyName, op: 'hset', field: f, value: hashValue }, `Set field "${f}"`).then(() => {
                  setHashField('');
                  setHashValue('');
                });
              }}
            >
              <PlusIcon size={14} /> Set field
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
          <div className="op-row op-row-pair">
            <input value={zMember} onChange={(e) => setZMember(e.target.value)} placeholder="member" />
            <input
              value={zScore}
              onChange={(e) => setZScore(e.target.value)}
              placeholder="score"
              type="number"
            />
            <button
              className="btn btn-primary btn-sm"
              disabled={busy || !zMember.trim() || zScore === ''}
              onClick={() => {
                const m = zMember.trim();
                const s = Number(zScore);
                run({ key: keyName, op: 'zadd', member: m, score: s }, `Set "${m}" → ${s}`).then(() => {
                  setZMember('');
                  setZScore('');
                });
              }}
            >
              <PlusIcon size={14} /> Add member
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
