import { Link } from 'react-router-dom';
import type { Book } from '../../db/types';
import { Rating } from './Rating';

interface Props {
  title: string;
  books: Book[];
  /** Cuántos caben antes de ofrecer "Ver todo" */
  limit?: number;
  onSeeAll?: () => void;
  seeAllLabel?: string;
}

/**
 * Estante horizontal de portadas. Aprovecha las portadas de Open Library
 * mucho mejor que la lista vertical, y deja ver más libros de un vistazo.
 */
export function BookShelf({ title, books, limit = 10, onSeeAll, seeAllLabel = 'Ver todo' }: Props) {
  if (books.length === 0) return null;
  const shown = books.slice(0, limit);

  return (
    <section className="shelf">
      <header className="shelf__head">
        <h2 className="shelf__title">{title}</h2>
        {onSeeAll && books.length > limit && (
          <button className="shelf__all" onClick={onSeeAll}>
            {seeAllLabel}
          </button>
        )}
      </header>

      <div className="shelf__scroll">
        {shown.map(book => (
          <Link key={book.id} to={`/libro/${book.id}`} className="shelf-card">
            <div className={`shelf-card__cover shelf-card__cover--${book.status}`}>
              {book.coverUrl ? (
                <img src={book.coverUrl} alt="" loading="lazy" />
              ) : (
                /* Sin portada: la tapa se compone con el título, no un hueco gris */
                <span className="shelf-card__fallback">{book.title}</span>
              )}
            </div>
            <p className="shelf-card__title">{book.title}</p>
            {book.rating ? (
              <Rating value={book.rating} />
            ) : (
              <p className="shelf-card__author">{book.author ?? ''}</p>
            )}
          </Link>
        ))}
      </div>
    </section>
  );
}
