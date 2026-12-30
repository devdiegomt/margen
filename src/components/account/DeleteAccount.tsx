import { useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { disablePush } from '../../lib/push';
import { forgetSyncState } from '../../lib/sync';
import { ConfirmDialog } from '../ui/ConfirmDialog';

interface Props {
  client: SupabaseClient;
  onDone: () => void;
  onError: (message: string) => void;
}

export function DeleteAccount({ client, onDone, onError }: Props) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  const remove = async () => {
    setConfirming(false);
    setBusy(true);
    try {
      const { error } = await client.rpc('delete_own_account');
      if (error) {
        console.error('delete_own_account falló', error);
        onError('No se pudo eliminar la cuenta. Intenta de nuevo o escríbenos.');
        return;
      }
      // La cuenta ya no existe; lo que sigue es limpieza local y no debe parecer un fallo
      await disablePush().catch(err => console.warn('No se pudo quitar la suscripción', err));
      await client.auth.signOut({ scope: 'local' });
      await forgetSyncState();
      onDone();
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button className="btn btn--outline btn--danger-outline" onClick={() => setConfirming(true)} disabled={busy}>
        {busy ? 'Eliminando…' : 'Eliminar mi cuenta'}
      </button>
      <ConfirmDialog
        open={confirming}
        title="¿Eliminar tu cuenta?"
        description="Se borran para siempre tu correo y todo lo sincronizado en la nube. Las notas de este dispositivo se quedan aquí."
        confirmLabel="Eliminar cuenta"
        onCancel={() => setConfirming(false)}
        onConfirm={() => void remove()}
      />
    </>
  );
}
