import { lazy, Suspense, useRef, useState } from 'react';

const ScanDialog = lazy(() => import('./ScanDialog').then(m => ({ default: m.ScanDialog })));

/**
 * Dos entradas separadas a propósito: con una sola, Android abre a veces
 * directamente la galería y no deja usar la cámara.
 */
export function ScanButton({ onText }: { onText: (text: string) => void }) {
  const camera = useRef<HTMLInputElement>(null);
  const gallery = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);

  const pick = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFile(e.target.files?.[0] ?? null);
    e.target.value = ''; // permite volver a elegir la misma foto
  };

  return (
    <div className="scan-entry">
      <button type="button" className="btn btn--outline" onClick={() => camera.current?.click()}>
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor"
             strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 8h3l2-3h6l2 3h3v11H4Z" /><circle cx="12" cy="13" r="3.5" />
        </svg>
        Escanear página
      </button>
      <button type="button" className="btn btn--ghost" onClick={() => gallery.current?.click()}>
        Elegir foto
      </button>
      <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={pick} aria-label="Tomar foto de la página" />
      <input ref={gallery} type="file" accept="image/*" hidden onChange={pick} aria-label="Elegir foto de la página" />

      {file && (
        <Suspense fallback={null}>
          <ScanDialog
            file={file}
            onClose={() => setFile(null)}
            onText={text => {
              setFile(null);
              onText(text);
            }}
          />
        </Suspense>
      )}
    </div>
  );
}
