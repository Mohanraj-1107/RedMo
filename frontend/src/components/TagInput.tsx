import { useState } from 'react';
import type { KeyboardEvent } from 'react';
import { CloseIcon } from './Icons';

interface Props {
  values: string[];
  onChange: (values: string[]) => void;
  placeholder?: string;
  disabled?: boolean;
  allowDuplicates?: boolean;
}

/** Chip/tag input: type and press Enter (or comma) to add an oval tag. */
export default function TagInput({
  values,
  onChange,
  placeholder,
  disabled,
  allowDuplicates = false,
}: Props) {
  const [draft, setDraft] = useState('');

  function commit(raw: string) {
    const v = raw.trim();
    if (!v) return;
    if (!allowDuplicates && values.includes(v)) {
      setDraft('');
      return;
    }
    onChange([...values, v]);
    setDraft('');
  }

  function remove(index: number) {
    onChange(values.filter((_, i) => i !== index));
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      commit(draft);
    } else if (e.key === 'Backspace' && draft === '' && values.length > 0) {
      remove(values.length - 1);
    }
  }

  return (
    <div className="tag-input">
      {values.map((v, i) => (
        <span className="tag" key={i}>
          <span className="tag-text">{v}</span>
          <button
            type="button"
            className="tag-x"
            disabled={disabled}
            aria-label={`Remove ${v}`}
            title={`Remove ${v}`}
            data-tooltip={`Remove ${v}`}
            onClick={() => remove(i)}
          >
            <CloseIcon size={12} />
          </button>
        </span>
      ))}
      <input
        value={draft}
        disabled={disabled}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={values.length === 0 ? placeholder : ''}
        aria-label={placeholder || 'Add item'}
      />
    </div>
  );
}
