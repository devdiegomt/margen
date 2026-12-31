import { useEffect, useRef, useState } from 'react';
import { loadPhoto, readPhoto, rotatePhoto, type Crop } from '../../lib/ocr';

interface Props {
  file: File;
  onText: (text: string) => void;
  onClose: () => void;
}

const FULL: Crop = { x: 0.04, y: 0.04, w: 0.92, h: 0.92 };
const MIN = 0.06;

type Handle = 'nw' | 'ne' | 'sw' | 'se' | 'move';
const CORNERS: { id: Handle; label: string }[] = [
  { id: 'nw', label: 'Esquina superior izquierda' },
  { id: 'ne', label: 'Esquina superior derecha' },
  { id: 'sw', label: 'Esquina inferior izquierda' },
  { id: 'se', label: 'Esquina inferior derecha' },
];

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Mueve la zona o una de sus esquinas, sin salirse de la foto. */
function adjust(c: Crop, handle: Handle, dx: number, dy: number): Crop {
  if (handle === 'move') {
    return { ...c, x: clamp(c.x + dx, 0, 1 - c.w), y: clamp(c.y + dy, 0, 1 - c.h) };
  }
  const right = c.x + c.w;
  const bottom = c.y + c.h;
  const x = handle.endsWith('w') ? clamp(c.x + dx, 0, right - MIN) : c.x;
  const y = handle.startsWith('n') ? clamp(c.y + dy, 0, bottom - MIN) : c.y;
  const x2 = handle.endsWith('e') ? clamp(right + dx, c.x + MIN, 1) : right;
  const y2 = handle.startsWith('s') ? clamp(bottom + dy, c.y + MIN, 1) : bottom;
  return { x, y, w: x2 - x, h: y2 - y };
}

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-0.02, 0],
  ArrowRight: [0.02, 0],
  ArrowUp: [0, -0.02],
  ArrowDown: [0, 0.02],
};

/** Encuadra el pasaje sobre la foto y lo convierte en texto. */
export function ScanDialog({ file, onText, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const reading = useRef<AbortController | null>(null);
  const drag = useRef<{ handle: Handle; x: number; y: number; from: Crop } | null>(null);

  const [photo, setPhoto] = useState<HTMLCanvasElement | null>(null);
  const [crop, setCrop] = useState<Crop>(FULL);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const el = dialog.current;
    if (el && !el.open) el.showModal();
    return () => reading.current?.abort();
  }, []);

  useEffect(() => {
    let cancelled = false;
    loadPhoto(file)
      .then(p => !cancelled && setPhoto(p))
      .catch(() => !cancelled && setError('No se pudo abrir la foto. Prueba con otra.'));
    return () => {
      cancelled = true;
    };
  }, [file]);

  useEffect(() => {
    const el = canvas.current;
    if (!el || !photo) return;
    el.width = photo.width;
    el.height = photo.height;
    el.getContext('2d')!.drawImage(photo, 0, 0);
  }, [photo]);

  const busy = progress !== null;

  const startDrag = (handle: Handle) => (e: React.PointerEvent) => {
    if (busy) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { handle, x: e.clientX, y: e.clientY, from: crop };
  };

  const moveDrag = (e: React.PointerEvent) => {
    const d = drag.current;
    const box = frame.current?.getBoundingClientRect();
    if (!d || !box) return;
    setCrop(adjust(d.from, d.handle, (e.clientX - d.x) / box.width, (e.clientY - d.y) / box.height));
  };

  const endDrag = () => {
    drag.current = null;
  };

  const nudge = (handle: Handle) => (e: React.KeyboardEvent) => {
    const step = ARROWS[e.key];
    if (!step || busy) return;
    e.preventDefault();
    setCrop(c => adjust(c, handle, ...step));
  };

  const read = async () => {
    if (!photo) return;
    const controller = new AbortController();
    reading.current = controller;
    setError(null);
    setProgress(0);
    try {
      const text = await readPhoto(photo, crop, setProgress, controller.signal);
      if (text) {
        onText(text);
        return;
      }
      setError('No encontré texto ahí. Acerca la cámara, busca buena luz y revisa que la página esté derecha.');
    } catch (err) {
      if (controller.signal.aborted) return;
      console.warn('El escaneo falló', err);
      setError(
        navigator.onLine
          ? 'No se pudo leer la foto. Intenta de nuevo.'
          : 'La primera vez necesitas conexión para descargar el lector.'
      );
    }
    setProgress(null);
  };

  return (
    <dialog ref={dialog} className="share scan" aria-labelledby="scan-title" onClose={onClose}>
      <div className="share__body">
        <h2 className="share__title" id="scan-title">Encuadra el pasaje</h2>

        <div className="scan__stage">
          {photo ? (
            <div className="scan__frame" ref={frame}>
              <canvas ref={canvas} role="img" aria-label="Foto de la página" />
              <div
                className="scan__crop"
                style={{
                  left: `${crop.x * 100}%`,
                  top: `${crop.y * 100}%`,
                  width: `${crop.w * 100}%`,
                  height: `${crop.h * 100}%`,
                }}
                onPointerDown={startDrag('move')}
                onPointerMove={moveDrag}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
              >
                {CORNERS.map(c => (
                  <button
                    key={c.id}
                    type="button"
                    className={`scan__corner scan__corner--${c.id}`}
                    aria-label={`${c.label}: muévela con las flechas`}
                    onPointerDown={startDrag(c.id)}
                    onKeyDown={nudge(c.id)}
                  />
                ))}
              </div>
            </div>
          ) : (
            !error && <span className="share__loading">Abriendo la foto…</span>
          )}
        </div>

        <p className={`scan__msg ${error ? 'scan__msg--error' : ''}`} role="status">
          {error ??
            (busy
              ? progress > 0
                ? `Leyendo… ${Math.round(progress * 100)} %`
                : 'Preparando el lector… (la primera vez tarda un poco)'
              : 'Mueve las esquinas para dejar solo el texto. La foto no sale de tu dispositivo.')}
        </p>

        <div className="share__actions">
          <button
            className="btn btn--ghost scan__rotate"
            onClick={() => {
              setPhoto(p => p && rotatePhoto(p));
              setCrop(FULL);
            }}
            disabled={!photo || busy}
          >
            Girar
          </button>
          <button className="btn btn--outline" onClick={onClose}>Cancelar</button>
          <button className="btn btn--primary" onClick={() => void read()} disabled={!photo || busy}>
            {busy ? 'Leyendo…' : 'Leer texto'}
          </button>
        </div>
      </div>
    </dialog>
  );
}
