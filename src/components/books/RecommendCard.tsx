import { useState } from 'react';
import { getRecommendations, type Recommendation } from '../../lib/recommend';
import { BuyLink } from './BuyLink';
import { useBooks } from '../../hooks/useBooks';

export function RecommendCard() {
  const { addBook } = useBooks();
  const [recs, setRecs] = useState<Recommendation[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [added, setAdded] = useState<Set<string>>(new Set());

  const ask = async () => {
    setLoading(true);
    setError(null);
    try {
      setRecs(await getRecommendations());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Algo salió mal.');
    } finally {
      setLoading(false);
    }
  };

  const addToQueue = async (r: Recommendation) => {
    await addBook({
      title: r.title,
      author: r.author,
      status: 'pendiente',
      coverUrl: r.coverUrl,
      year: r.year,
    });
    setAdded(prev => new Set(prev).add(r.title));
  };

  return (
    <section className="card data-card recommend">
      <h2>¿Qué leer después?</h2>
      <p>Según tus libros, puntuaciones y tags (sin enviar el contenido de tus notas).</p>
      <div className="data-card__row">
        <button className="btn btn--primary" onClick={ask} disabled={loading}>
          {loading ? 'Pensando…' : recs ? 'Otras recomendaciones' : 'Recomiéndame'}
        </button>
      </div>

      {error && <p className="data-card__msg data-card__msg--error">{error}</p>}

      {recs && (
        <ul className="rec-list">
          {recs.map(r => (
            <li key={r.title} className="rec">
              <div className="rec__cover">
                {r.coverUrl ? (
                  <img src={r.coverUrl} alt="" loading="lazy" />
                ) : (
                  <span className="rec__fallback">{r.title}</span>
                )}
              </div>

              <div className="rec__body">
                <p className="rec__title">{r.title}</p>
                {(r.author || r.year) && (
                  <p className="rec__author">
                    {[r.author, r.year].filter(Boolean).join(' · ')}
                  </p>
                )}
                {r.reason && <p className="rec__reason">{r.reason}</p>}
                <button
                  className="btn btn--outline rec__add"
                  onClick={() => addToQueue(r)}
                  disabled={added.has(r.title)}
                >
                  {added.has(r.title) ? 'En la fila ✓' : '+ A la fila'}
                </button>
                <BuyLink title={r.title} author={r.author} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
