import { useState } from 'react';
import { useBooks } from '../hooks/useBooks';
import { usePendings } from '../hooks/usePendings';
import { BookForm } from '../components/books/BookForm';
import { BookCard } from '../components/books/BookCard';
import { BookShelf } from '../components/books/BookShelf';
import { PendingPreview } from '../components/pendings/PendingPreview';
import { DailyQuote } from '../components/notes/DailyQuote';
import { Onboarding } from '../components/onboarding/Onboarding';
import { ProtectNotice } from '../components/account/ProtectNotice';
import { RecommendCard } from '../components/books/RecommendCard';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import type { BookStatus } from '../db/types';

const SECTIONS: { status: BookStatus; title: string }[] = [
  { status: 'leyendo', title: 'Leyendo ahora' },
  { status: 'pendiente', title: 'En la fila' },
  { status: 'terminado', title: 'Terminados' },
];

export function Library() {
  const { books, addBook } = useBooks();
  const { pendings, togglePending } = usePendings();
  const [showForm, setShowForm] = useState(false);
  const [showAll, setShowAll] = useState(false);

  const counts = useLiveQuery(async () => {
    const map: Record<string, number> = {};
    await db.notes.each(n => {
      if (!n.deletedAt) map[n.bookId] = (map[n.bookId] ?? 0) + 1;
    });
    return map;
  }, []);

  if (!books) return null;

  const reading = books.filter(b => b.status === 'leyendo');
  const queued = books.filter(b => b.status === 'pendiente');
  const finished = books.filter(b => b.status === 'terminado');
  const bookTitle = (id?: string) => books.find(b => b.id === id)?.title;

  return (
    <div className="page">
      <div className="page__header">
        <h1>Biblioteca</h1>
        <button className="btn btn--primary" onClick={() => setShowForm(v => !v)}>
          {showForm ? 'Cerrar' : '+ Nuevo libro'}
        </button>
      </div>

      <ProtectNotice />
      <Onboarding />

      {showForm && (
        <BookForm
          onSubmit={async data => {
            await addBook(data);
            setShowForm(false);
          }}
          onCancel={() => setShowForm(false)}
        />
      )}

      <DailyQuote />

      {/* Vista de estantes: portadas en horizontal */}
      {!showAll && (
        <>
          <BookShelf
            title="Leyendo ahora"
            books={reading}
            onSeeAll={() => setShowAll(true)}
          />
          <BookShelf
            title="En la fila"
            books={queued}
            onSeeAll={() => setShowAll(true)}
          />
          <BookShelf
            title="Terminados"
            books={finished}
            limit={8}
            onSeeAll={() => setShowAll(true)}
          />

          <PendingPreview
            pendings={pendings ?? []}
            bookTitle={bookTitle}
            onToggle={p => togglePending(p.id, p.done)}
          />

          {books.length > 0 && (
            <button className="library__toggle" onClick={() => setShowAll(true)}>
              Ver la biblioteca completa
            </button>
          )}
        </>
      )}

      {/* Vista de lista: la de siempre, con más detalle por libro */}
      {showAll && (
        <>
          <button className="library__toggle" onClick={() => setShowAll(false)}>
            ← Volver a los estantes
          </button>

          {SECTIONS.map(({ status, title }) => {
            const group = books.filter(b => b.status === status);
            if (group.length === 0) return null;
            return (
              <section key={status} className="library-section">
                <h2 className="library-section__title">{title}</h2>
                <div className="book-grid">
                  {group.map(b => (
                    <BookCard key={b.id} book={b} noteCount={counts?.[b.id] ?? 0} />
                  ))}
                </div>
              </section>
            );
          })}
        </>
      )}

      {books.length > 0 && <RecommendCard />}
    </div>
  );
}
