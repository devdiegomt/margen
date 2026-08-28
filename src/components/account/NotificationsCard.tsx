import { useEffect, useState } from 'react';
import { currentSubscription, disablePush, enablePush, pushSupported, updateHour } from '../../lib/push';
import { HourPicker } from '../ui/HourPicker';

export function NotificationsCard() {
  const [enabled, setEnabled] = useState(false);
  const [hour, setHour] = useState(8);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  useEffect(() => {
    currentSubscription().then(sub => setEnabled(Boolean(sub)));
  }, []);

  if (!pushSupported()) {
    return (
      <div className="card data-card">
        <h3>Cita del día</h3>
        <p>
          Este navegador no soporta notificaciones. En iPhone funcionan solo si instalas
          Margen en la pantalla de inicio.
        </p>
      </div>
    );
  }

  const toggle = async () => {
    setBusy(true);
    setMessage(null);
    try {
      if (enabled) {
        await disablePush();
        setEnabled(false);
        setMessage({ kind: 'ok', text: 'Notificaciones desactivadas.' });
      } else {
        await enablePush(hour);
        setEnabled(true);
        setMessage({ kind: 'ok', text: `Listo: recibirás una cita cada día hacia las ${hour}:00.` });
      }
    } catch (err) {
      setMessage({ kind: 'error', text: err instanceof Error ? err.message : 'Algo salió mal.' });
    } finally {
      setBusy(false);
    }
  };

  const changeHour = async (h: number) => {
    setHour(h);
    if (enabled) {
      await updateHour(h);
      setMessage({ kind: 'ok', text: `Hora actualizada a las ${h}:00.` });
    }
  };

  return (
    <div className="card data-card">
      <h3>Cita del día</h3>
      <p>
        Una notificación diaria con uno de tus subrayados. Requiere sesión iniciada y que
        tus notas estén sincronizadas.
      </p>
      <div className="data-card__row">
        <label className="data-card__inline">
          <span>a las</span>
          <HourPicker value={hour} onChange={changeHour} />
        </label>
        <button className={`btn ${enabled ? 'btn--outline' : 'btn--primary'}`} onClick={toggle} disabled={busy}>
          {busy ? 'Un momento…' : enabled ? 'Desactivar' : 'Activar'}
        </button>
      </div>
      {message && (
        <p className={`data-card__msg data-card__msg--${message.kind}`}>{message.text}</p>
      )}
    </div>
  );
}
