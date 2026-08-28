import { useState } from 'react';
import { usePendings } from '../hooks/usePendings';
import { useBooks } from '../hooks/useBooks';
import { PendingItem } from '../components/pendings/PendingItem';
import { EmptyState } from '../components/ui/EmptyState';

export function Pendings() {
  const { pendings, addPending, togglePending, deletePending } = usePendings();
  const { books } = useBooks();
  const [content, setContent] = useState('');
  const [bookId, setBookId] = useState('');
  const [dueAt, setDueAt] = useState('');

  const submit = () => {
    if (!content.trim()) return;
    addPending(content.trim(), bookId || undefined, dueAt || undefined);
    setContent('');
    setBookId('');
    setDueAt('');
  };

  const open = (pendings?.filter(p => !p.done) ?? []).sort((a, b) => {
    if (a.dueAt && b.dueAt) return a.dueAt.localeCompare(b.dueAt);
    if (a.dueAt) return -1;
    if (b.dueAt) return 1;
    return b.createdAt.localeCompare(a.createdAt);
  });
  const done = pendings?.filter(p => p.done) ?? [];
  const bookTitle = (id?: string) => books?.find(b => b.id === id)?.title;

  return (
    <div className="page">
      <div className="page__header">
        <h1>Pendientes</h1>
      </div>

      <div className="pending-form card">
        <input
          className="pending-form__what"
          value={content}
          onChange={e => setContent(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && submit()}
          placeholder="¿Qué quieres retomar?"
          aria-label="Pendiente"
        />

        <div className="pending-form__row">
          <label className="pending-form__field">
            <span>Para cuándo</span>
            <input
              type="date"
              value={dueAt}
              onChange={e => setDueAt(e.target.value)}
              aria-label="Fecha límite (opcional)"
            />
          </label>

          <label className="pending-form__field">
            <span>Libro</span>
            <select value={bookId} onChange={e => setBookId(e.target.value)}>
              <option value="">Ninguno</option>
              {books?.map(b => (
                <option key={b.id} value={b.id}>{b.title}</option>
              ))}
            </select>
          </label>
        </div>

        <button
          className="btn btn--primary pending-form__submit"
          onClick={submit}
          disabled={!content.trim()}
        >
          Agregar pendiente
        </button>
      </div>

      {open.length === 0 && done.length === 0 && (
        <EmptyState
          title="Nada pendiente"
          hint="Anota aquí los temas que no quieres olvidar: releer un capítulo, buscar al autor, contrastar una idea."
        />
      )}

      {open.length > 0 && (
        <ul className="pending-list">
          {open.map(p => (
            <PendingItem
              key={p.id}
              pending={p}
              bookTitle={bookTitle(p.bookId)}
              onToggle={() => togglePending(p.id, p.done)}
              onDelete={() => deletePending(p.id)}
            />
          ))}
        </ul>
      )}

      {done.length > 0 && (
        <>
          <h2 className="pending-list__done-title">Completados</h2>
          <ul className="pending-list pending-list--done">
            {done.map(p => (
              <PendingItem
                key={p.id}
                pending={p}
                bookTitle={bookTitle(p.bookId)}
                onToggle={() => togglePending(p.id, p.done)}
                onDelete={() => deletePending(p.id)}
              />
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
