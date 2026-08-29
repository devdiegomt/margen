import { Link } from 'react-router-dom';
import type { Pending } from '../../db/types';
import { dueState, formatDue } from '../../lib/dates';

interface Props {
  pendings: Pending[];
  bookTitle: (id?: string) => string | undefined;
  onToggle: (p: Pending) => void;
}

/** Los tres pendientes más próximos, en la biblioteca. */
export function PendingPreview({ pendings, bookTitle, onToggle }: Props) {
  const open = pendings.filter(p => !p.done);
  if (open.length === 0) return null;

  const shown = open.slice(0, 3);

  return (
    <section className="shelf">
      <header className="shelf__head">
        <h2 className="shelf__title">Pendientes</h2>
        {open.length > 3 && (
          <Link to="/pendientes" className="shelf__all">Ver todo</Link>
        )}
      </header>

      <ul className="preview-list">
        {shown.map(p => (
          <li key={p.id} className="preview-item">
            <button
              className="preview-item__check"
              onClick={() => onToggle(p)}
              aria-label={`Marcar "${p.content}" como hecho`}
            >
              <span className="preview-item__box" />
            </button>
            <div className="preview-item__body">
              <span className="preview-item__text">{p.content}</span>
              {bookTitle(p.bookId) && (
                <span className="preview-item__book">{bookTitle(p.bookId)}</span>
              )}
            </div>
            {p.dueAt && (
              <span className={`pending__due pending__due--${dueState(p.dueAt)}`}>
                {formatDue(p.dueAt)}
              </span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
