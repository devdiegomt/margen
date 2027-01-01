import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { importJSON } from '../lib/exporter';
import { downloadBackup } from '../lib/protection';
import { AccountCard } from '../components/account/AccountCard';
import { NotificationsCard } from '../components/account/NotificationsCard';
import { FeedbackCard } from '../components/ui/FeedbackCard';
import { ThemeCard } from '../components/ui/ThemeCard';

export function Data() {
  const fileRef = useRef<HTMLInputElement>(null);
  const accountRef = useRef<HTMLElement>(null);
  const focus = (useLocation().state as { focus?: string } | null)?.focus;
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  // Quien llega desde el aviso de la biblioteca va directo a la cuenta
  useEffect(() => {
    if (focus === 'cuenta') accountRef.current?.scrollIntoView();
  }, [focus]);

  const handleExport = async () => {
    await downloadBackup();
    setMessage({ kind: 'ok', text: 'Respaldo descargado. Guárdalo donde no lo pierdas.' });
  };

  const handleImport = async (file: File) => {
    try {
      const raw = await file.text();
      const counts = await importJSON(raw);
      setMessage({
        kind: 'ok',
        text:
          counts.books + counts.notes + counts.pendings === 0
            ? 'Este dispositivo ya tenía todo lo del respaldo.'
            : `Importado: ${counts.books} libros, ${counts.notes} notas, ${counts.pendings} pendientes.`,
      });
    } catch (err) {
      setMessage({ kind: 'error', text: err instanceof Error ? err.message : 'No se pudo importar el archivo.' });
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div className="page">
      <div className="page__header"><h1>Ajustes</h1></div>

      <FeedbackCard />

      <section className="settings">
  <h2 className="settings__title">Apariencia</h2>
  <ThemeCard />
</section>

      <section className="settings settings--anchor" ref={accountRef}>
        <h2 className="settings__title">Cuenta y sincronización</h2>
        <AccountCard />
      </section>

      <section className="settings">
        <h2 className="settings__title">Notificaciones</h2>
        <NotificationsCard />
      </section>

      <section className="settings">
        <h2 className="settings__title">Tus datos</h2>

        <div className="card data-card">
          <h3>Respaldo completo</h3>
          <p>
            Todo lo que escribes vive en <strong>este dispositivo</strong>. Descarga una
            copia de vez en cuando, o úsala para pasar tus notas a otro teléfono.
          </p>
          <div className="data-card__row">
            <button className="btn btn--primary" onClick={handleExport}>
              Descargar respaldo
            </button>
            <button className="btn btn--outline" onClick={() => fileRef.current?.click()}>
              Importar
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={e => {
                const f = e.target.files?.[0];
                if (f) handleImport(f);
              }}
            />
          </div>
          <p className="data-card__hint">
            Al importar se combina con lo que ya tienes: agrega lo que falta, recupera lo que
            borraste y, si algo está repetido, conserva la versión más reciente. No borra nada.
          </p>
          {message && (
            <p className={`data-card__msg data-card__msg--${message.kind}`}>{message.text}</p>
          )}
        </div>

        <div className="card data-card">
          <h3>Notas de un libro</h3>
          <p>
            Desde cada libro puedes usar <strong>Descargar notas</strong> para obtener un
            archivo de texto con sus citas e ideas, listo para Obsidian, Notion o donde
            prefieras.
          </p>
        </div>
      </section>

      <footer className="settings__foot">
        <a href="/privacidad.html" target="_blank" rel="noopener noreferrer">
          Política de privacidad
        </a>
        <span aria-hidden="true">·</span>
        <a href="/eliminar-cuenta.html" target="_blank" rel="noopener noreferrer">
          Eliminar mi cuenta
        </a>
      </footer>
    </div>
  );
}
