import type { ReactNode } from 'react';
import { CheckIcon, AlertIcon, CloseIcon } from './Icons';

export interface ToastItem {
  id: number;
  type: 'success' | 'error' | 'info';
  message: string;
}

interface Props {
  toasts: ToastItem[];
  onDismiss: (id: number) => void;
}

function icon(type: ToastItem['type']): ReactNode {
  if (type === 'success') return <CheckIcon size={16} />;
  if (type === 'error') return <AlertIcon size={16} />;
  return <span className="toast-dot" />;
}

export default function ToastHost({ toasts, onDismiss }: Props) {
  return (
    <div className="toast-host">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`toast toast-${t.type}`}
          role={t.type === 'error' ? 'alert' : 'status'}
          aria-live={t.type === 'error' ? 'assertive' : 'polite'}
          aria-atomic="true"
        >
          <span className="toast-icon">{icon(t.type)}</span>
          <span className="toast-msg">{t.message}</span>
          <button className="toast-close" onClick={() => onDismiss(t.id)} aria-label="Dismiss notification" title="Dismiss" data-tooltip="Dismiss">
            <CloseIcon size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
