import { useState } from 'react';
import type { KeyboardEvent } from 'react';
import { createConnection, updateConnection, testUnsaved, errorMessage } from '../api';
import { CloseIcon, PlugIcon } from './Icons';
import type { Connection, ConnectionInput } from '../types';

interface Props {
  connection: Connection | null;
  onClose: () => void;
  onSaved: () => void;
  notify: (type: 'success' | 'error' | 'info', message: string) => void;
}

export default function ConnectionModal({ connection, onClose, onSaved, notify }: Props) {
  const [name, setName] = useState(connection?.connectionName ?? '');
  const [host, setHost] = useState(connection?.host ?? '127.0.0.1');
  const [port, setPort] = useState(connection ? String(connection.port) : '6379');
  const [username, setUsername] = useState(connection?.redisUserName ?? '');
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testMsg, setTestMsg] = useState<{ ok: boolean; text: string } | null>(null);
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

  function buildInput(): ConnectionInput {
    return {
      connectionName: name,
      host,
      port: Number(port),
      redisUserName: username || undefined,
      redisPassword: password || undefined,
    };
  }

  async function handleSave() {
    setSaving(true);
    try {
      if (connection) {
        await updateConnection(connection.connectionId, buildInput());
        notify('success', 'Connection updated');
      } else {
        await createConnection(buildInput());
        notify('success', 'Connection created');
      }
      onSaved();
    } catch (e) {
      notify('error', errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  async function handleTest() {
    setTesting(true);
    setTestMsg(null);
    try {
      const r = await testUnsaved(buildInput());
      setTestMsg(r.reachable ? { ok: true, text: `Reachable (${r.ping ?? 'PONG'})` } : { ok: false, text: `Not reachable: ${r.message ?? ''}` });
    } catch (e) {
      setTestMsg({ ok: false, text: errorMessage(e) });
    } finally {
      setTesting(false);
    }
  }

  return (
      <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="connection-modal-title"
        onKeyDown={handleDialogKeyDown}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <h2 id="connection-modal-title">{connection ? 'Edit connection' : 'New connection'}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close dialog" title="Close" data-tooltip="Close">
            <CloseIcon size={18} />
          </button>
        </div>

        <label className="field">
          <span>Name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Production cache" autoFocus />
        </label>
        <div className="field-row">
          <label className="field">
            <span>Host</span>
            <input value={host} onChange={(e) => setHost(e.target.value)} placeholder="127.0.0.1" />
          </label>
          <label className="field field-port">
            <span>Port</span>
            <input type="number" value={port} onChange={(e) => setPort(e.target.value)} placeholder="6379" />
          </label>
        </div>
        <div className="field-row">
          <label className="field">
            <span>Username <em className="muted">(optional)</em></span>
            <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="default" />
          </label>
          <label className="field">
            <span>Password <em className="muted">(optional)</em></span>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
          </label>
        </div>

        {testMsg && (
          <div className={`test-result ${testMsg.ok ? 'ok' : 'bad'}`} role={testMsg.ok ? 'status' : 'alert'} aria-live={testMsg.ok ? 'polite' : 'assertive'}>
            <PlugIcon size={15} /> {testMsg.text}
          </div>
        )}

        <div className="modal-actions">
          <button className="btn btn-ghost" onClick={handleTest} disabled={saving || testing}>
            {testing ? 'Testing…' : 'Test connection'}
          </button>
          <div className="spacer" />
          <button className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
            {saving ? 'Saving…' : connection ? 'Save changes' : 'Create'}
          </button>
        </div>
      </div>
    </div>
  );
}
