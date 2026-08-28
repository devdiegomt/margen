import { useState } from 'react';
import { Popover } from './Popover';
import type { Book } from '../../db/types';

interface Props {
  books: Book[];
  value: string;                    // id del libro o ''
  onChange: (bookId: string) => void;
  emptyLabel?: string;
}

/** Selector de libro propio: reemplaza el <select> del sistema. */
export function BookSelect({ books, value, onChange, emptyLabel = 'Ninguno' }: Props) {
  const [open, setOpen] = useState(false);
  const selected = books.find(b => b.id === value);

  const pick = (id: string) => {
    onChange(id);
    setOpen(false);
  };

  return (
    <div className="picker">
      <button
        type="button"
        className={`picker__trigger ${value ? 'has-value' : ''}`}
        onClick={() => setOpen(o => !o)}
        aria-expanded={open}
      >
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor"
             strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 4v16" /><path d="M8.5 4v16" /><path d="M13 4v16" />
        </svg>
        <span className="picker__label">{selected ? selected.title : emptyLabel}</span>
        <span className="picker__caret" aria-hidden="true">▾</span>
      </button>

      <Popover open={open} onClose={() => setOpen(false)} label="Elegir libro">
        <ul className="options" role="listbox">
          <li>
            <button
              type="button"
              className={`options__item ${!value ? 'is-selected' : ''}`}
              onClick={() => pick('')}
            >
              {emptyLabel}
            </button>
          </li>
          {books.map(b => (
            <li key={b.id}>
              <button
                type="button"
                className={`options__item ${value === b.id ? 'is-selected' : ''}`}
                onClick={() => pick(b.id)}
              >
                {b.coverUrl ? (
                  <img src={b.coverUrl} alt="" className="options__cover" loading="lazy" />
                ) : (
                  <span className="options__cover options__cover--empty" />
                )}
                <span className="options__text">
                  <strong>{b.title}</strong>
                  {b.author && <small>{b.author}</small>}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </Popover>
    </div>
  );
}
