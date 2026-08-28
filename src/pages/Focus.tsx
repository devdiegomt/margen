import { useFocusStats } from '../hooks/useFocusStats';
import { EmptyState } from '../components/ui/EmptyState';

export function Focus() {
  const s = useFocusStats();
  if (!s) return null;

  if (!s.hasAnyActivity) {
    return (
      <div className="page">
        <div className="page__header"><h1>Enfoque</h1></div>
        <EmptyState
          title="Aquí verás tu ritmo de lectura"
          hint="A medida que escribas notas y uses el temporizador, esta página irá mostrando cuánto has leído cada semana."
        />
      </div>
    );
  }

  const maxMinutes = Math.max(1, ...s.days.map(d => d.minutes));
  const weekEmpty = s.minutesWeek === 0;

  return (
    <div className="page">
      <div className="page__header"><h1>Enfoque</h1></div>

      {/* El resumen en una frase va antes que los números sueltos */}
      <p className="focus__lead">
        {s.notesWeek > 0 ? (
          <>
            Esta semana escribiste <strong>{s.notesWeek}</strong>{' '}
            {s.notesWeek === 1 ? 'nota' : 'notas'}
            {s.minutesWeek > 0 && (
              <> y leíste <strong>{s.minutesWeek} minutos</strong> con el temporizador</>
            )}.
          </>
        ) : s.minutesWeek > 0 ? (
          <>Esta semana leíste <strong>{s.minutesWeek} minutos</strong> con el temporizador.</>
        ) : (
          <>Esta semana todavía no has anotado nada. Un subrayado basta para empezar.</>
        )}
      </p>

      <div className="stats-row">
        <div className="stat card">
          <span className="stat__value">{s.notesWeek}</span>
          <span className="stat__label">notas esta semana</span>
        </div>
        <div className="stat card">
          <span className="stat__value">{s.minutesWeek}</span>
          <span className="stat__label">min de lectura</span>
        </div>
        <div className="stat card">
          <span className="stat__value">{s.reading}</span>
          <span className="stat__label">{s.reading === 1 ? 'libro en curso' : 'libros en curso'}</span>
        </div>
        <div className="stat card">
          <span className="stat__value">{s.finished}</span>
          <span className="stat__label">terminados</span>
        </div>
      </div>

      <section className="card focus__chart-card">
        <header className="focus__chart-head">
          <h2>Minutos de lectura</h2>
          <span>últimos 7 días</span>
        </header>

        {weekEmpty ? (
          <p className="focus__chart-empty">
            No usaste el temporizador esta semana. Puedes iniciarlo desde el botón de
            arriba cuando quieras leer sin interrupciones.
          </p>
        ) : (
          <div
            className="week-chart"
            role="img"
            aria-label={`Minutos por día: ${s.days.map(d => `${d.label} ${d.minutes}`).join(', ')}`}
          >
            {s.days.map(d => (
              <div key={d.date} className="week-chart__col">
                <span className="week-chart__count">{d.minutes > 0 ? d.minutes : ''}</span>
                <div
                  className={`week-chart__bar ${d.minutes > 0 ? 'has-value' : ''}`}
                  style={{ height: `${Math.max(3, (d.minutes / maxMinutes) * 100)}%` }}
                />
                <span className="week-chart__label">{d.label}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Lo acumulado va abajo: no debe competir con la semana */}
      <section className="card focus__totals">
        <h2>En total</h2>
        <ul>
          <li><strong>{s.notesTotal}</strong> {s.notesTotal === 1 ? 'nota' : 'notas'}</li>
          <li><strong>{s.quotesTotal}</strong> {s.quotesTotal === 1 ? 'cita guardada' : 'citas guardadas'}</li>
          <li><strong>{s.sessionsTotal}</strong> {s.sessionsTotal === 1 ? 'sesión' : 'sesiones'} de lectura</li>
        </ul>
      </section>
    </div>
  );
}
