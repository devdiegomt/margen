/**
 * Lee el texto de una foto dentro del dispositivo: la imagen nunca se sube.
 * El motor (Tesseract, ~6 MB) se descarga la primera vez que se usa y queda en caché.
 */

/** Zona elegida, en fracciones (0-1) del ancho y alto de la imagen. */
export interface Crop {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Suficiente para leer una página entera sin agotar la memoria de un teléfono modesto. */
const MAX_SIDE = 3000;
/** Tesseract lee mejor cuando las letras miden al menos unos 30 px. */
const MIN_CROP_WIDTH = 1400;

/** `thresholding_method` no está en los tipos de tesseract.js, pero el motor lo acepta. */
const SAUVOLA = { thresholding_method: '2' } as Partial<import('tesseract.js').WorkerParams>;

/** Decodifica la foto ya enderezada según la cámara, reducida a un tamaño manejable. */
export async function loadPhoto(file: Blob): Promise<HTMLCanvasElement> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Gira un cuarto de vuelta a la derecha. */
export function rotatePhoto(source: HTMLCanvasElement): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = source.height;
  canvas.height = source.width;
  const ctx = canvas.getContext('2d')!;
  ctx.translate(canvas.width, 0);
  ctx.rotate(Math.PI / 2);
  ctx.drawImage(source, 0, 0);
  return canvas;
}

/**
 * Pasa a grises y suaviza el grano de la foto (núcleo 1-2-1, dos veces).
 * A mano y no con ctx.filter porque Safari no lo soporta.
 */
function smooth(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d')!;
  const { width: w, height: h } = canvas;
  const image = ctx.getImageData(0, 0, w, h);
  const px = image.data;
  let from = new Float32Array(w * h);
  let to = new Float32Array(w * h);
  for (let i = 0; i < from.length; i++) {
    from[i] = 0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2];
  }

  // En cada pasada: `step` es la distancia al vecino, `at` la posición en ese eje
  const pass = (step: number, last: number, at: (i: number) => number) => {
    for (let i = 0; i < from.length; i++) {
      const before = at(i) > 0 ? from[i - step] : from[i];
      const after = at(i) < last ? from[i + step] : from[i];
      to[i] = (before + 2 * from[i] + after) / 4;
    }
    [from, to] = [to, from];
  };
  for (let n = 0; n < 2; n++) {
    pass(1, w - 1, i => i % w);
    pass(w, h - 1, i => Math.floor(i / w));
  }

  for (let i = 0; i < from.length; i++) {
    px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = from[i];
  }
  ctx.putImageData(image, 0, 0);
}

function cropPhoto(source: HTMLCanvasElement, crop: Crop): HTMLCanvasElement {
  const w = crop.w * source.width;
  const h = crop.h * source.height;
  const scale = Math.min(2, Math.max(1, MIN_CROP_WIDTH / w));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  canvas
    .getContext('2d')!
    .drawImage(source, crop.x * source.width, crop.y * source.height, w, h, 0, 0, canvas.width, canvas.height);
  smooth(canvas);
  return canvas;
}

/** Une los renglones de la página en texto corrido. */
export function cleanOcrText(raw: string): string {
  return raw
    .split('\n')
    .map(line => line.replace(/(^|\s)[|¦](?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim()) // bordes de página
    .filter(line => /[\p{L}\p{N}]/u.test(line)) // manchas y bordes: renglones sin letras
    .join('\n')
    .replace(/(\p{L})[-‐¬]\n(?=\p{Ll})/gu, '$1') // pala-⏎bra → palabra
    .replace(/\n(?![—–])/g, ' ') // los diálogos conservan su renglón
    .trim();
}

/**
 * Reconoce el texto de la zona elegida. `onProgress` va de 0 a 1.
 * Al abortar `signal` se detiene el motor y la promesa se rechaza.
 */
export async function readPhoto(
  source: HTMLCanvasElement,
  crop: Crop,
  onProgress: (value: number) => void,
  signal: AbortSignal
): Promise<string> {
  const { createWorker } = await import('tesseract.js');
  signal.throwIfAborted();

  let fail: (reason: unknown) => void = () => {};
  const failed = new Promise<never>((_, reject) => {
    fail = reject;
  });
  signal.addEventListener('abort', () => fail(signal.reason), { once: true });

  const starting = createWorker('spa', 1, {
    workerPath: `${__OCR_PATH__}/worker.min.js`,
    corePath: __OCR_PATH__,
    langPath: __OCR_PATH__,
    workerBlobURL: false,
    cacheMethod: 'none', // de la caché se encarga el service worker
    logger: m => {
      if (m.status === 'recognizing text') onProgress(m.progress);
    },
    errorHandler: fail,
  });

  try {
    const worker = await Promise.race([starting, failed]);
    // Umbral por zonas (Sauvola): el global pierde los renglones que quedan en sombra
    await Promise.race([worker.setParameters(SAUVOLA), failed]);
    // Se entregan los bytes ya listos: si el motor se apaga mientras él mismo
    // convierte la imagen, lanza un error que nadie puede capturar.
    const blob = await new Promise<Blob | null>(resolve => cropPhoto(source, crop).toBlob(resolve));
    if (!blob) throw new Error('No se pudo preparar la foto.');
    const bytes = new Uint8Array(await blob.arrayBuffer());
    signal.throwIfAborted();
    const { data } = await Promise.race([worker.recognize(bytes as unknown as Blob), failed]);
    return cleanOcrText(data.text);
  } finally {
    // También si se canceló mientras arrancaba
    void starting.then(w => w.terminate()).catch(() => {});
  }
}
