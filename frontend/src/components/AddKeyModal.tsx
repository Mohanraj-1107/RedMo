import { useState } from 'react';
import type { KeyboardEvent } from 'react';
import { createKey, errorMessage } from '../api';
import { CloseIcon, PlusIcon, TrashIcon } from './Icons';
import type { KeyCreateInput, RedisType } from '../types';

interface Props {
  connectionId: number;
  onClose: () => void;
  onCreated: (keyName: string) => void;
  notify: (type: 'success' | 'error' | 'info', message: string) => void;
}

const TYPES: { value: RedisType; label: string; desc: string }[] = [
  { value: 'string', label: 'String', desc: 'A single text value' },
  { value: 'list', label: 'List', desc: 'Ordered strings' },
  { value: 'set', label: 'Set', desc: 'Unique members' },
  { value: 'hash', label: 'Hash', desc: 'Field → value' },
  { value: 'zset', label: 'Sorted Set', desc: 'Scored members' },
];

interface HashRow {
  field: string;
  value: string;
}

interface ZsetRow {
  member: string;
  score: string;
}

export default function AddKeyModal({ connectionId, onClose, onCreated, notify }: Props) {
  const [type, setType] = useState<RedisType>('string');
  const [key, setKey] = useState('');
  const [ttl, setTtl] = useState('');
  const [stringValue, setStringValue] = useState('');
  const [items, setItems] = useState<string[]>(['']);
  const [hashRows, setHashRows] = useState<HashRow[]>([{ field: '', value: '' }]);
  const [zsetRows, setZsetRows] = useState<ZsetRow[]>([{ member: '', score: '' }]);
  const [saving, setSaving] = useState(false);
  function handleDialogKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'Escape') {
      e.stopPropagation();
      onClose();
      return;
    }
    if (e.key !== 'Tab') return;
    const focusable = Array.from(
      e.currentTarget.querySelectorAll<HTMLElement>(
        'button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select:not(:disabled), [tabindex]:not([tabindex="-1"])',
      ),
    ).filter((el) => !el.hasAttribute('hidden'));
    if (focusable.length === 0) {
      e.preventDefault();
      return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  function selectType(t: RedisType) {
    setType(t);
    setStringValue('');
    setItems(['']);
    setHashRows([{ field: '', value: '' }]);
    setZsetRows([{ member: '', score: '' }]);
  }

  function buildInput(): KeyCreateInput | null {
    const trimmedKey = key.trim();
    if (!trimmedKey) {
      notify('error', 'Key name is required');
      return null;
    }
    const ttlNum = ttl ? Number(ttl) : undefined;
    if (ttl && (Number.isNaN(ttlNum) || ttlNum! < 0)) {
      notify('error', 'TTL must be a non-negative number');
      return null;
    }
    switch (type) {
      case 'string':
        return { key: trimmedKey, type, stringValue, ttl: ttlNum };
      case 'list':
      case 'set': {
        const values = items.map((s) => s.trim()).filter((s) => s !== '');
        if (values.length === 0) {
          notify('error', `Add at least one ${type === 'list' ? 'element' : 'member'}`);
          return null;
        }
        return { key: trimmedKey, type, listValues: values, ttl: ttlNum };
      }
      case 'hash': {
        const fields: Record<string, string> = {};
        for (const row of hashRows) {
          const f = row.field.trim();
          if (f !== '') fields[f] = row.value;
        }
        if (Object.keys(fields).length === 0) {
          notify('error', 'Add at least one field');
          return null;
        }
        return { key: trimmedKey, type, hashFields: fields, ttl: ttlNum };
      }
      case 'zset': {
        const members: { member: string; score: number }[] = [];
        for (const row of zsetRows) {
          const m = row.member.trim();
          const s = Number(row.score);
          if (m === '') continue;
          if (row.score === '' || Number.isNaN(s)) {
            notify('error', `Score for "${m}" must be a number`);
            return null;
          }
          members.push({ member: m, score: s });
        }
        if (members.length === 0) {
          notify('error', 'Add at least one member');
          return null;
        }
        return { key: trimmedKey, type, zsetMembers: members, ttl: ttlNum };
      }
    }
  }

  async function handleSubmit() {
    const input = buildInput();
    if (!input) return;
    setSaving(true);
    try {
      await createKey(connectionId, input);
      notify('success', `Key "${input.key}" created`);
      onCreated(input.key);
    } catch (e) {
      notify('error', errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  return (
      <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal modal-wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-key-title"
        onKeyDown={handleDialogKeyDown}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <h2 id="add-key-title">Add key</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close dialog" title="Close" data-tooltip="Close">
            <CloseIcon size={18} />
          </button>
        </div>

        <label className="field">
          <span>Data type</span>
          <select value={type} onChange={(e) => selectType(e.target.value as RedisType)}>
            {TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label} — {t.desc}
              </option>
            ))}
          </select>
        </label>

        <label className="field">
          <span>Key name</span>
          <input value={key} onChange={(e) => setKey(e.target.value)} placeholder="e.g. mykey" autoFocus />
        </label>

        {type === 'string' && (
          <label className="field">
            <span>Value</span>
            <textarea rows={3} value={stringValue} onChange={(e) => setStringValue(e.target.value)} placeholder="value" />
          </label>
        )}

        {(type === 'list' || type === 'set') && (
          <div className="field">
            <span>{type === 'list' ? 'Elements' : 'Members'}</span>
            <div className="rows">
              {items.map((it, i) => (
                <div className="row" key={i}>
                  <input
                    value={it}
                    onChange={(e) => setItems((prev) => prev.map((v, j) => (j === i ? e.target.value : v)))}
                    placeholder={`${type === 'list' ? 'element' : 'member'} ${i + 1}`}
                  />
                  <button
                    type="button"
                    className="icon-btn danger"
                    disabled={items.length === 1}
                    aria-label={`Remove element row ${i + 1}`}
                    title="Remove row"
                    data-tooltip="Remove row"
                    onClick={() => setItems((prev) => prev.filter((_, j) => j !== i))}
                  >
                    <TrashIcon size={14} />
                  </button>
                </div>
              ))}
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setItems((prev) => [...prev, ''])}>
                <PlusIcon size={14} /> Add {type === 'list' ? 'element' : 'member'}
              </button>
            </div>
          </div>
        )}

        {type === 'hash' && (
          <div className="field">
            <span>Fields</span>
            <div className="rows">
              {hashRows.map((r, i) => (
                <div className="row row-pair" key={i}>
                  <input
                    placeholder="field"
                    value={r.field}
                    onChange={(e) => setHashRows((prev) => prev.map((v, j) => (j === i ? { ...v, field: e.target.value } : v)))}
                  />
                  <input
                    placeholder="value"
                    value={r.value}
                    onChange={(e) => setHashRows((prev) => prev.map((v, j) => (j === i ? { ...v, value: e.target.value } : v)))}
                  />
                  <button
                    type="button"
                    className="icon-btn danger"
                    disabled={hashRows.length === 1}
                    aria-label={`Remove hash field row ${i + 1}`}
                    title="Remove row"
                    data-tooltip="Remove row"
                    onClick={() => setHashRows((prev) => prev.filter((_, j) => j !== i))}
                  >
                    <TrashIcon size={14} />
                  </button>
                </div>
              ))}
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setHashRows((prev) => [...prev, { field: '', value: '' }])}>
                <PlusIcon size={14} /> Add field
              </button>
            </div>
          </div>
        )}

        {type === 'zset' && (
          <div className="field">
            <span>Members and scores</span>
            <div className="rows">
              {zsetRows.map((r, i) => (
                <div className="row row-pair" key={i}>
                  <input
                    placeholder="member"
                    value={r.member}
                    onChange={(e) => setZsetRows((prev) => prev.map((v, j) => (j === i ? { ...v, member: e.target.value } : v)))}
                  />
                  <input
                    placeholder="score"
                    type="number"
                    value={r.score}
                    onChange={(e) => setZsetRows((prev) => prev.map((v, j) => (j === i ? { ...v, score: e.target.value } : v)))}
                  />
                  <button
                    type="button"
                    className="icon-btn danger"
                    disabled={zsetRows.length === 1}
                    aria-label={`Remove sorted-set member row ${i + 1}`}
                    title="Remove row"
                    data-tooltip="Remove row"
                    onClick={() => setZsetRows((prev) => prev.filter((_, j) => j !== i))}
                  >
                    <TrashIcon size={14} />
                  </button>
                </div>
              ))}
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setZsetRows((prev) => [...prev, { member: '', score: '' }])}>
                <PlusIcon size={14} /> Add member
              </button>
            </div>
          </div>
        )}

        <label className="field">
          <span>TTL seconds <em className="muted">(optional)</em></span>
          <input type="number" value={ttl} onChange={(e) => setTtl(e.target.value)} placeholder="no expiry" />
        </label>

        <div className="modal-actions">
          <div className="spacer" />
          <button className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-primary" onClick={handleSubmit} disabled={saving}>
            {saving ? 'Creating…' : 'Create key'}
          </button>
        </div>
      </div>
    </div>
  );
}
