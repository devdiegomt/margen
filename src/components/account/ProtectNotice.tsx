import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { downloadBackup, findUnprotected, snoozeProtection, type Unprotected } from '../../lib/protection';

/** Con sesión, damos tiempo a que termine la sincronización de apertura antes de avisar. */
const SYNC_SETTLE_MS = 15_000;

function describe({ notes, books }: Unprotected): string {
  const parts = [
    notes > 0 && `${notes} ${notes === 1 ? 'nota' : 'notas'}`,
    books > 0 && `${books} ${books === 1 ? 'libro' : 'libros'}`,
  ].filter(Boolean);
  return parts.join(' y ') || 'tus pendientes';
}

/** Avisa a quien tiene notas que solo existen en este dispositivo. */
export function ProtectNotice() {
  const navigate = useNavigate();
  const [refresh, setRefresh] = useState(0);
  const [signedIn, setSignedIn] = useState<boolean | null>(supabase ? null : false);
  const [settled, setSettled] = useState(false);
  const [saved, setSaved] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSignedIn(Boolean(s)));
    const timer = window.setTimeout(() => setSettled(true), SYNC_SETTLE_MS);
    return () => {
      data.subscription.unsubscribe();
      window.clearTimeout(timer);
    };
  }, []);

  const risk = useLiveQuery(() => findUnprotected(), [refresh]);

  if (saved) {
    return (
      <section className="card data-card protect" role="status">
        <h2>Copia descargada</h2>
        <p>
          Guárdala fuera de este teléfono, por ejemplo en tu correo o en Drive. Para
          recuperarla: Datos → Importar.
        </p>
        <button className="btn btn--outline" onClick={() => setSaved(false)}>Entendido</button>
      </section>
    );
  }

  if (!risk || signedIn === null || (signedIn && !settled)) return null;

  const openAccount = () => navigate('/datos', { state: { focus: 'cuenta' } });
  const backup = async () => {
    setFailed(false);
    try {
      await downloadBackup();
      setSaved(true);
      setRefresh(n => n + 1);
    } catch (err) {
      console.warn('No se pudo descargar el respaldo', err);
      setFailed(true);
    }
  };

  return (
    <section className="card data-card protect" aria-labelledby="protect-title">
      <h2 id="protect-title">
        {signedIn ? 'Hay cambios sin sincronizar' : 'Protege lo que has escrito'}
      </h2>
      <p>
        {signedIn ? (
          <>Llevan más de un día solo en este dispositivo: <strong>{describe(risk)}</strong>.</>
        ) : (
          <>
            Solo en este dispositivo: <strong>{describe(risk)}</strong>. Estamos preparando una
            nueva versión de Margen
            {supabase
              ? '; con una cuenta gratis, todo te estará esperando ahí, y también si cambias de teléfono.'
              : '; descarga una copia para no perder nada al cambiar.'}
          </>
        )}
      </p>
      <div className="data-card__actions">
        {supabase && (
          <button className="btn btn--primary" onClick={openAccount}>
            {signedIn ? 'Revisar sincronización' : 'Crear cuenta'}
          </button>
        )}
        <button className="btn btn--outline" onClick={() => void backup()}>Descargar copia</button>
        <button
          className="btn btn--ghost"
          onClick={() => {
            snoozeProtection();
            setRefresh(n => n + 1);
          }}
        >
          Ahora no
        </button>
      </div>
      {failed && (
        <p className="data-card__msg data-card__msg--error">No se pudo descargar la copia. Intenta de nuevo.</p>
      )}
    </section>
  );
}
